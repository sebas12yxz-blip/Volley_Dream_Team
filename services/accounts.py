"""Cuentas de usuario y su equipo, guardados en instance/accounts.db."""
import json
import re
import secrets
import sqlite3
from contextlib import closing
from pathlib import Path

from werkzeug.security import check_password_hash, generate_password_hash

INSTANCE_DIR = Path(__file__).resolve().parent.parent / "instance"
DB_FILE = INSTANCE_DIR / "accounts.db"
KEY_FILE = INSTANCE_DIR / "secret_key"
MIN_PASSWORD = 8


class AccountError(ValueError):
    """Los datos no sirven para crear la cuenta o entrar en ella."""


def secret_key():
    """Clave que firma las sesiones. Se crea la primera vez."""
    INSTANCE_DIR.mkdir(exist_ok=True)
    if not KEY_FILE.exists():
        KEY_FILE.write_text(secrets.token_hex(32), encoding="ascii")
    return KEY_FILE.read_text(encoding="ascii")


def _query(sql, values=()):
    INSTANCE_DIR.mkdir(exist_ok=True)
    with closing(sqlite3.connect(DB_FILE)) as db, db:
        db.row_factory = sqlite3.Row
        db.execute("""CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL UNIQUE COLLATE NOCASE,
            password TEXT NOT NULL,
            team TEXT NOT NULL DEFAULT 'null')""")
        cursor = db.execute(sql, values)
        return cursor.fetchone(), cursor.lastrowid


def register(username, password):
    if not isinstance(username, str) or not re.fullmatch(r"[\w.-]{3,20}", username):
        raise AccountError("El usuario debe tener de 3 a 20 letras, números, puntos o guiones, sin espacios.")
    if not isinstance(password, str) or not MIN_PASSWORD <= len(password) <= 200:
        raise AccountError(f"La contraseña debe tener al menos {MIN_PASSWORD} caracteres.")
    try:
        _, user_id = _query("INSERT INTO users (username, password) VALUES (?, ?)",
                            (username, generate_password_hash(password)))
    except sqlite3.IntegrityError as error:
        raise AccountError("Ese usuario ya existe. Elige otro o inicia sesión.") from error
    return user_id


def login(username, password):
    row, _ = _query("SELECT id, password FROM users WHERE username = ?", (str(username),))
    if not row or not check_password_hash(row["password"], str(password)):
        raise AccountError("El usuario o la contraseña no son correctos.")
    return row["id"]


def get(user_id):
    """Datos públicos de la cuenta, o None si ya no existe."""
    row, _ = _query("SELECT username, team FROM users WHERE id = ?", (user_id,))
    return row and {"username": row["username"], "team": json.loads(row["team"])}


def save_team(user_id, team):
    _query("UPDATE users SET team = ? WHERE id = ?", (json.dumps(team), user_id))


def delete(user_id, password):
    row, _ = _query("SELECT password FROM users WHERE id = ?", (user_id,))
    if not row or not check_password_hash(row["password"], str(password)):
        raise AccountError("La contraseña no es correcta.")
    _query("DELETE FROM users WHERE id = ?", (user_id,))
