import mysql from "mysql2/promise";

// Ids are compared letter by letter: Firebase user ids that differ only in upper and lower case are different people.
const ID = "VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL";
const TABLES = [
    // What members write: posts, questions, answers, articles and projects. One row each, so nobody overwrites another.
    `records (kind ${ID}, id ${ID}, owner ${ID}, parent ${ID} DEFAULT '', created_at CHAR(24) NOT NULL, data MEDIUMTEXT NOT NULL,
        PRIMARY KEY (kind, id), KEY by_time (kind, created_at), KEY by_parent (kind, parent))`,
    `likes (kind ${ID}, record_id ${ID}, user_id ${ID}, PRIMARY KEY (kind, record_id, user_id))`,
    `pictures (post_id ${ID} PRIMARY KEY, data MEDIUMTEXT NOT NULL)`,
    // The lists teachers write. The version stops two teachers from overwriting each other.
    `content (name ${ID} PRIMARY KEY, data MEDIUMTEXT NOT NULL, version INT NOT NULL)`,
    `profiles (user_id ${ID} PRIMARY KEY, email VARCHAR(255) NOT NULL, data MEDIUMTEXT NOT NULL, version INT NOT NULL)`,
    `team_open (user_id ${ID} PRIMARY KEY, name VARCHAR(80) NOT NULL, avatar VARCHAR(600) NOT NULL)`,
    `team_requests (to_user ${ID}, from_user ${ID}, status VARCHAR(10) NOT NULL, to_email VARCHAR(255) NOT NULL DEFAULT '', data TEXT NOT NULL,
        PRIMARY KEY (to_user, from_user), KEY by_sender (from_user))`
];

export async function openDatabase(options) {
    const pool = mysql.createPool({ charset: "utf8mb4", connectionLimit: 8, ...options });
    for (const table of TABLES) {
        await pool.query(`CREATE TABLE IF NOT EXISTS ${table} ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
    }
    return pool;
}

export async function inTransaction(pool, action) {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const result = await action(connection);
        await connection.commit();
        return result;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}
