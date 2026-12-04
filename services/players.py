"""Lee players.json, lo valida y añade los datos calculados (edad, OVR, foto)."""
import json
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_FILE = ROOT / "data" / "players.json"
IMAGE_DIR = ROOT / "static" / "img" / "players"
IMAGE_EXTENSIONS = (".jpg", ".jpeg", ".png", ".webp")

STATS = ("attack", "block", "serve", "reception", "defense", "setting")
ACHIEVEMENT_TYPES = {"gold", "silver", "bronze", "award"}

# Peso de cada estadística en la media general, según la posición.
OVR_WEIGHTS = {
    "S": {"setting": 0.65, "defense": 0.12, "serve": 0.12, "block": 0.11},
    "OPP": {"attack": 0.60, "serve": 0.22, "block": 0.14, "defense": 0.04},
    "OH": {"attack": 0.42, "reception": 0.22, "serve": 0.18, "defense": 0.12, "block": 0.06},
    "MB": {"block": 0.52, "attack": 0.40, "serve": 0.08},
    "L": {"reception": 0.47, "defense": 0.47, "setting": 0.06},
}

# Los pesos favorecen a los especialistas (al líbero solo se le mide lo que mejor hace).
# Para poder comparar posiciones, el tramo de la izquierda pasa a valer el de la derecha.
OVR_SCALE = {
    "S": ((81, 93), (81, 93)),
    "OPP": ((82, 90), (81, 94)),
    "OH": ((81, 90), (80, 94)),
    "MB": ((82, 90), (81, 92)),
    "L": ((82, 92), (80, 89)),
}


class DataError(ValueError):
    """El contenido de players.json no es válido."""


def load_catalog():
    try:
        data = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    except json.JSONDecodeError as error:
        raise DataError(
            f"players.json tiene un error de formato en la línea {error.lineno}: {error.msg}"
        ) from error

    teams = {team["code"]: team for team in data["teams"]}
    images = _find_images()
    seen = set()
    players = []
    for player in data["players"]:
        _validate(player, teams, seen)
        players.append({
            **player,
            "age": _age(player["birthdate"]),
            "ovr": _ovr(player),
            "image": images.get(player["id"]),
        })

    return {
        "ranking_date": data["ranking_date"],
        "teams": sorted(data["teams"], key=lambda team: team["ranking"]),
        "players": players,
    }


def _validate(player, teams, seen):
    name = player.get("id") or player.get("name") or "jugador sin id"
    required = ("id", "name", "team", "number", "position", "birthdate", "height",
                "spike_reach", "block_reach", "hand", "club", "stats",
                "achievements", "summary", "strength")
    missing = [field for field in required if field not in player]
    if missing:
        raise DataError(f"{name}: faltan los campos {', '.join(missing)}")
    if name in seen:
        raise DataError(f"{name}: el id está repetido")
    seen.add(name)
    if player["team"] not in teams:
        raise DataError(f"{name}: la selección {player['team']} no existe en teams")
    if player["position"] not in OVR_WEIGHTS:
        raise DataError(f"{name}: la posición {player['position']} no es válida")
    for stat in STATS:
        value = player["stats"].get(stat)
        if not isinstance(value, int) or not 1 <= value <= 99:
            raise DataError(f"{name}: {stat} debe ser un número entero entre 1 y 99")
    for item in player["achievements"]:
        if item.get("type") not in ACHIEVEMENT_TYPES:
            raise DataError(f"{name}: hay un logro con un type no válido")


def _age(birthdate):
    if not birthdate:
        return None
    born, today = date.fromisoformat(birthdate), date.today()
    return today.year - born.year - ((today.month, today.day) < (born.month, born.day))


def _ovr(player):
    weights = OVR_WEIGHTS[player["position"]]
    raw = sum(player["stats"][stat] * weight for stat, weight in weights.items())
    (raw_low, raw_high), (low, high) = OVR_SCALE[player["position"]]
    scaled = low + (raw - raw_low) * (high - low) / (raw_high - raw_low)
    return max(1, min(99, round(scaled)))


def _find_images():
    """Relaciona cada id con su foto, si ya está en la carpeta."""
    return {
        file.stem: f"/static/img/players/{file.name}"
        for file in IMAGE_DIR.iterdir()
        if file.suffix.lower() in IMAGE_EXTENSIONS
    }
