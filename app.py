"""Volley Dream Team: servidor Flask."""
import mimetypes
import os

from flask import Flask, jsonify, render_template, request, session

from services import accounts
from services.players import DataError, load_catalog

# En Windows el registro puede asociar .js a text/plain, y el navegador
# rechazaría los módulos de JavaScript.
mimetypes.add_type("text/javascript", ".js")

app = Flask(__name__)
app.json.ensure_ascii = False
app.json.sort_keys = False
app.config.update(
    SECRET_KEY=accounts.secret_key(),
    SESSION_COOKIE_NAME="volley_session",
    SESSION_COOKIE_SAMESITE="Lax",
    MAX_CONTENT_LENGTH=16 * 1024,
    # En el servidor publicado (HTTPS), la cookie de sesión no viaja por HTTP.
    SESSION_COOKIE_SECURE=os.environ.get("VOLLEY_HTTPS") == "1",
)


@app.get("/")
def index():
    return render_template("index.html")


@app.get("/api/players")
def api_players():
    try:
        return jsonify(load_catalog())
    except DataError as error:
        return jsonify(error=str(error)), 500


@app.errorhandler(accounts.AccountError)
def account_error(error):
    return jsonify(error=str(error)), 400


def _body():
    data = request.get_json()
    return data if isinstance(data, dict) else {}


def _start_session(user_id):
    session.clear()
    session.permanent = True
    session["user"] = user_id
    return jsonify(user=accounts.get(user_id))


@app.get("/api/account")
def api_account():
    return jsonify(user=accounts.get(session.get("user")))


@app.post("/api/account")
def api_register():
    data = _body()
    return _start_session(accounts.register(data.get("username"), data.get("password")))


@app.delete("/api/account")
def api_delete_account():
    accounts.delete(session.get("user"), _body().get("password"))
    session.clear()
    return jsonify(user=None)


@app.post("/api/session")
def api_login():
    data = _body()
    return _start_session(accounts.login(data.get("username"), data.get("password")))


@app.delete("/api/session")
def api_logout():
    session.clear()
    return jsonify(user=None)


@app.put("/api/team")
def api_save_team():
    if not accounts.get(session.get("user")):
        return jsonify(error="Tu sesión terminó. Vuelve a entrar."), 401
    accounts.save_team(session["user"], _body())
    return jsonify(saved=True)


if __name__ == "__main__":
    app.run(debug=True)
