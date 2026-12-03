"""Volley Dream Team: servidor Flask."""
import mimetypes

from flask import Flask, jsonify, render_template

from services.players import DataError, load_catalog

# En Windows el registro puede asociar .js a text/plain, y el navegador
# rechazaría los módulos de JavaScript.
mimetypes.add_type("text/javascript", ".js")

app = Flask(__name__)
app.json.ensure_ascii = False
app.json.sort_keys = False


@app.get("/")
def index():
    return render_template("index.html")


@app.get("/api/players")
def api_players():
    try:
        return jsonify(load_catalog())
    except DataError as error:
        return jsonify(error=str(error)), 500


if __name__ == "__main__":
    app.run(debug=True)
