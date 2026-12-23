package br.com.treino.wear.data

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.Transaction
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase
import kotlinx.coroutines.flow.Flow

/** Exercicio do treino em andamento no site (id = exId do site, ex.: "supino-reto"). */
@Entity(tableName = "exercicio")
data class ExercicioEntity(
    @PrimaryKey val id: String,
    val nome: String,
    /** Descanso do exercicio no site; 0 = usar o padrao do relogio. */
    val descansoSeg: Int = 0,
    val feitas: Int = 0,
    val total: Int = 0,
    val ordem: Int = 0,
    /** Carga/reps sugeridas pelo site para a proxima serie (sugReps 0 = sem sugestao). */
    val sugCarga: Double = 0.0,
    val sugReps: Int = 0,
)

/** Sessao de cardio feita no relogio, a caminho do site. [uuid] e a chave de idempotencia. */
@Entity(tableName = "cardio")
data class CardioEntity(
    @PrimaryKey val uuid: String,
    /** Nome da modalidade como o site conhece (ex.: "Esteira"). */
    val tipo: String,
    val minutos: Int,
    /** Inicio da sessao (epoch ms). */
    val timestamp: Long,
    /** 0 = sem leitura de frequencia cardiaca. */
    val fcMedia: Int,
    val fcMax: Int,
    val fcMin: Int,
    val enviada: Boolean = false,
)

/** Linha unica: ha treino em andamento no site? */
@Entity(tableName = "estado")
data class EstadoEntity(
    @PrimaryKey val id: Int = 0,
    val ativo: Boolean = false,
    val treino: String = "",
)

/** Serie registrada. [uuid] e a chave de idempotencia usada tambem na casca e na pagina. */
@Entity(tableName = "serie")
data class SerieEntity(
    @PrimaryKey val uuid: String,
    val exercicioId: String,
    val exercicio: String,
    val cargaKg: Double,
    val reps: Int,
    val timestamp: Long,
    /** true = entregue ao Data Layer (o Play Services cuida da entrega ao celular). */
    val enviada: Boolean = false,
)

@Dao
abstract class TreinoDao {
    @Query("SELECT * FROM exercicio ORDER BY ordem")
    abstract fun exercicios(): Flow<List<ExercicioEntity>>

    @Query("SELECT * FROM estado WHERE id = 0")
    abstract fun estado(): Flow<EstadoEntity?>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    abstract suspend fun inserirExercicios(lista: List<ExercicioEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    abstract suspend fun gravarEstado(estado: EstadoEntity)

    @Query("DELETE FROM exercicio")
    abstract suspend fun limparExercicios()

    @Transaction
    open suspend fun substituirTreino(estado: EstadoEntity, lista: List<ExercicioEntity>) {
        limparExercicios()
        inserirExercicios(lista)
        gravarEstado(estado)
    }

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    abstract suspend fun inserirSerie(serie: SerieEntity)

    @Query("SELECT * FROM serie WHERE enviada = 0 ORDER BY timestamp")
    abstract suspend fun pendentes(): List<SerieEntity>

    @Query("UPDATE serie SET enviada = 1 WHERE uuid = :uuid")
    abstract suspend fun marcarEnviada(uuid: String)

    @Query("SELECT * FROM serie WHERE exercicioId = :id ORDER BY timestamp DESC LIMIT 1")
    abstract fun ultima(id: String): Flow<SerieEntity?>

    /** Mostra a serie feita ja no relogio; o site republica o valor certo logo depois. */
    @Query("UPDATE exercicio SET feitas = feitas + 1 WHERE id = :id")
    abstract suspend fun incrementarFeitas(id: String)

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    abstract suspend fun inserirCardio(cardio: CardioEntity)

    @Query("SELECT * FROM cardio WHERE enviada = 0 ORDER BY timestamp")
    abstract suspend fun cardiosPendentes(): List<CardioEntity>

    @Query("UPDATE cardio SET enviada = 1 WHERE uuid = :uuid")
    abstract suspend fun marcarCardioEnviado(uuid: String)
}

@Database(
    entities = [ExercicioEntity::class, EstadoEntity::class, SerieEntity::class, CardioEntity::class],
    version = 3,
    exportSchema = false,
)
abstract class TreinoDb : RoomDatabase() {
    abstract fun dao(): TreinoDao

    companion object {
        /** v2 -> v3: sugestao do site no exercicio e tabela de cardio. Preserva series ainda nao enviadas. */
        private val MIGRACAO_2_3 = object : Migration(2, 3) {
            override fun migrate(db: SupportSQLiteDatabase) {
                db.execSQL("ALTER TABLE exercicio ADD COLUMN sugCarga REAL NOT NULL DEFAULT 0.0")
                db.execSQL("ALTER TABLE exercicio ADD COLUMN sugReps INTEGER NOT NULL DEFAULT 0")
                db.execSQL(
                    "CREATE TABLE IF NOT EXISTS cardio (uuid TEXT NOT NULL, tipo TEXT NOT NULL, " +
                        "minutos INTEGER NOT NULL, timestamp INTEGER NOT NULL, fcMedia INTEGER NOT NULL, " +
                        "fcMax INTEGER NOT NULL, fcMin INTEGER NOT NULL, enviada INTEGER NOT NULL, " +
                        "PRIMARY KEY(uuid))",
                )
            }
        }

        fun criar(context: Context): TreinoDb =
            Room.databaseBuilder(context, TreinoDb::class.java, "treino-wear.db")
                .addMigrations(MIGRACAO_2_3)
                // v1 era so desenvolvimento (ids numericos, sem casca): nao ha o que migrar.
                .fallbackToDestructiveMigration(dropAllTables = true)
                .build()
    }
}
