from flask import Flask, render_template, request, jsonify
import sqlite3
from datetime import datetime

app = Flask(__name__)
DB_NAME = "database.db"

def init_db():
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()
    # Tabel Jadwal Obat
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS medicines (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            dosage TEXT NOT NULL,
            schedule_time TEXT NOT NULL,
            instruction TEXT NOT NULL,
            taken_today INTEGER DEFAULT 0
        )
    ''')
    # Tabel Log Monitoring
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            medicine_name TEXT NOT NULL,
            dosage TEXT NOT NULL,
            taken_at TEXT NOT NULL
        )
    ''')
    conn.commit()
    conn.close()

@app.route("/")
def index():
    return render_template("index.html")

# API: Ambil semua data obat dan riwayat monitoring
@app.route("/api/data", methods=["GET"])
def get_data():
    conn = sqlite3.connect(DB_NAME)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    
    cursor.execute("SELECT * FROM medicines ORDER BY schedule_time ASC")
    medicines = [dict(row) for row in cursor.fetchall()]
    
    cursor.execute("SELECT * FROM logs ORDER BY id DESC LIMIT 10")
    logs = [dict(row) for row in cursor.fetchall()]
    
    conn.close()
    return jsonify({"medicines": medicines, "logs": logs})

# API: Tambah jadwal obat baru
@app.route("/api/medicines", methods=["POST"])
def add_medicine():
    data = request.json
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO medicines (name, dosage, schedule_time, instruction, taken_today)
        VALUES (?, ?, ?, ?, 0)
    ''', (data["name"], data["dosage"], data["schedule_time"], data["instruction"]))
    conn.commit()
    conn.close()
    return jsonify({"message": "Obat berhasil ditambahkan"}), 201

# API: Tandai obat sudah diminum (Monitoring)
@app.route("/api/medicines/<int:med_id>/take", methods=["POST"])
def take_medicine(med_id):
    conn = sqlite3.connect(DB_NAME)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    
    cursor.execute("SELECT * FROM medicines WHERE id = ?", (med_id,))
    med = cursor.fetchone()
    
    if med:
        now = datetime.now().strftime("%d-%m-%Y %H:%M:%S")
        cursor.execute("UPDATE medicines SET taken_today = 1 WHERE id = ?", (med_id,))
        cursor.execute('''
            INSERT INTO logs (medicine_name, dosage, taken_at)
            VALUES (?, ?, ?)
        ''', (med["name"], med["dosage"], now))
        conn.commit()
        
    conn.close()
    return jsonify({"message": "Status konsumsi berhasil dicatat"})

# API: Reset status harian obat
@app.route("/api/medicines/reset", methods=["POST"])
def reset_daily():
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()
    cursor.execute("UPDATE medicines SET taken_today = 0")
    conn.commit()
    conn.close()
    return jsonify({"message": "Status harian berhasil direset"})

# API: Hapus jadwal obat
@app.route("/api/medicines/<int:med_id>", methods=["DELETE"])
def delete_medicine(med_id):
    conn = sqlite3.connect(DB_NAME)
    cursor = conn.cursor()
    cursor.execute("DELETE FROM medicines WHERE id = ?", (med_id,))
    conn.commit()
    conn.close()
    return jsonify({"message": "Obat berhasil dihapus"})

if __name__ == "__main__":
    init_db()
    app.run(debug=True)