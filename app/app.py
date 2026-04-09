from __future__ import annotations

from datetime import datetime, timedelta
from types import SimpleNamespace
from flask import Flask, render_template, url_for, Blueprint, redirect
import json


def build_mock_state() -> dict:
    now = datetime(2026, 4, 8, 10, 4)

    analytics = {
        "balance": 843484,
        "comments_today": 7,
        "comments_week": 252,
        "pending_count": 1307,
        "processed_comments_count": 11218,
        "reviews_processed": 643,
        "reviews_today": 4,
        "reviews_week": 4,
        "qr_submits": 45,
        "qr_positive": 15,
        "qr_negative": 30,
        "qr_opens": 5,
        "social_metrics": {
            "comments_processed": 11722,
            "spam_deleted": 200,
            "blocked_users": 2,
            "new_participants": 8,
            "exited_participants": 7,
        },
        "review_metrics": {
            "points_2gis": 1,
            "points_yandex": 2,
            "negative_deleted": 25,
            "average_2gis": 4.62,
            "average_yandex": 4.41,
            "average_total": 4.51,
        },
        "top_users": [
            [1, "Победа Тестовый", "ВКонтакте", 680],
            [2, "Светлана Мажуга", "ВКонтакте", 243],
            [3, "Svetlana_zhnu", "Telegram", 208],
            [4, "Сергей Инфомотор", "ВКонтакте", 160],
            [5, "Алексей Симонов", "ВКонтакте", 86],
            [6, "infotonusv", "Telegram", 79],
            [7, "Mary", "Telegram", 56],
            [8, "Ozerogonoye", "Telegram", 32],
            [9, "Ozeroalty", "Telegram", 31],
        ],
        "key_posts": [
            {
                "platform": "ВКонтакте",
                "title": "ТЕСТ 3",
                "max_comments": 37,
                "negative_comments": 10,
                "positive_comments": 4,
                "total_comments": 75,
                "post_id": 1486,
            },
            {
                "platform": "Telegram",
                "title": "Тест Реклазы 25.01",
                "max_comments": 27,
                "negative_comments": 6,
                "positive_comments": 3,
                "total_comments": 27,
                "post_id": 5647,
            },
            {
                "platform": "MAX",
                "title": "⚽️ ⚽️ ⚽️ ⚽️ ⚽️",
                "max_comments": 246,
                "negative_comments": 7,
                "positive_comments": 114,
                "total_comments": 246,
                "post_id": "mid.ffffbebb7b63bac1019ce2cc64c3065c",
            },
        ],
        "active_cards": [
            ["Без названия", "2GIS", 26],
            ["Без названия", "Яндекс", 13],
            ["Без названия", "Яндекс", 6],
            ["Без названия", "2GIS", 1],
            ["Без названия", "2GIS", 1],
            ["Без названия", "2GIS", 1],
            ["Без названия", "2GIS", 1],
        ],
        "history_rows": [
            {"date": "08.04.2026 09:11", "type": "Прогноз настроения", "scope": "Все платформы", "status": "Готов"},
            {"date": "07.04.2026 18:44", "type": "Причины негатива", "scope": "VK + TG + MAX", "status": "Готов"},
            {"date": "07.04.2026 16:29", "type": "Критические угрозы", "scope": "Отзывы", "status": "Готов"},
        ],
    }

    stream_items = [
        {
            "id": 101,
            "category": "review",
            "tab": "reviews",
            "created_at": now - timedelta(minutes=15),
            "platform": "2gis",
            "response_key": 10,
            "post_text": "Победа, агентство, Санкт-Петербург проспект Обуховской Обороны, 112 лит И",
            "rating": 5,
            "username": "Максим Балышев",
            "comment_text": "Максим Балышев: Рекомендую это агентство. Работаем с ними по SMM, всё отлично",
            "bot_response": "Максим, спасибо большое за такой тёплый отзыв! Ваше доверие — как крепкий кофе по утрам: заряжает и вдохновляет делать ещё лучше. Рады, что вместе творим классный SMM!",
            "approved": 0,
        },
        {
            "id": 102,
            "category": "review",
            "tab": "reviews",
            "created_at": now - timedelta(hours=1, minutes=8),
            "platform": "yandex",
            "response_key": 9,
            "post_text": "Победа, цифровое агентство, Казань, Казань г. (Казанский городской округ, Татарстан респ., Россия)",
            "rating": 5,
            "username": "Светлана Мажуга",
            "comment_text": "Светлана Мажуга: молодцы!!!",
            "bot_response": "Спасибо, Светлана! Ваш энергичный отзыв — как аплодисменты на нашем маленьком шоу. Мы в деле и настроены на Победу!",
            "approved": 0,
        },
        {
            "id": 201,
            "category": "comment",
            "tab": "comments",
            "created_at": now - timedelta(minutes=6),
            "platform": "vk",
            "response_key": 7,
            "post_text": "Пост про запуск нового мини-сервиса аналитики",
            "rating": None,
            "username": "Победа Тестовый",
            "comment_text": "А это вообще будет работать без ручной модерации?",
            "bot_response": "Да, можно запустить гибридный или автономный режим. В демо всё работает локально и ничего не публикуется наружу.",
            "approved": 0,
        },
        {
            "id": 202,
            "category": "comment",
            "tab": "comments",
            "created_at": now - timedelta(minutes=28),
            "platform": "telegram",
            "response_key": 3,
            "post_text": "Обсуждение под постом о MAX",
            "rating": None,
            "username": "Mary",
            "comment_text": "Это выглядит как слишком рекламный ответ, можно мягче?",
            "bot_response": "Понимаем. Такой ответ можно сразу отредактировать перед подтверждением и проверить более нейтральную подачу.",
            "approved": 0,
        },
        {
            "id": 301,
            "category": "complaint",
            "tab": "complaints",
            "created_at": now - timedelta(minutes=21),
            "platform": "2gis",
            "response_key": 2,
            "post_text": "Победа, агентство, Санкт-Петербург проспект Обуховской Обороны, 112 лит И",
            "rating": 1,
            "username": "Аноним",
            "comment_text": "Никто не отвечает и вообще всё плохо",
            "bot_response": "В отзыве содержатся признаки неконструктивного и недостоверного описания взаимодействия. Просим проверить публикацию на соответствие правилам площадки.",
            "report_text": "Отзыв содержит признаки недостоверности и не описывает подтверждённый клиентский опыт. Просим провести проверку.",
            "moderation_comment": "Жалоба готова к отправке",
            "approved": 3,
        },
        {
            "id": 302,
            "category": "complaint",
            "tab": "complaints",
            "created_at": now - timedelta(hours=2),
            "platform": "yandex",
            "response_key": 4,
            "post_text": "Победа, цифровое агентство, Казань, Казань г.",
            "rating": 2,
            "username": "Без имени",
            "comment_text": "Не понравилось, одни обещания",
            "bot_response": "Жалоба сформирована. В демо кабинете отправка имитируется локально.",
            "report_text": "Публикация не содержит конкретики и фактов взаимодействия, просим модерацию проверить отзыв.",
            "moderation_comment": "Платформа: Яндекс",
            "approved": 1,
        },
    ]

    # Сводный таб «Все»
    all_tab = stream_items.copy()

    db_entries = [
        {
            "pending_id": item["id"],
            "comment_id": item["id"],
            "category": item["category"],
            "date_processed": item["created_at"],
            "date_response": now + timedelta(hours=3, minutes=item["id"] % 11),
            "platform": item["platform"],
            "username": item["username"],
            "post_text": item["post_text"],
            "original_comment": item["comment_text"],
            "bot_response": item["bot_response"],
            "tonality": item["response_key"],
            "rating": item["rating"],
            "status": (
                "отклонён" if item["id"] in {101, 102}
                else "согласован" if item["category"] == "comment"
                else "в обработке" if item["category"] == "complaint"
                else "ожидает"
            ),
            "moderator_response": item.get("moderation_comment", "-"),
        }
        for item in stream_items
    ]

    balance_history = []
    running_balance = analytics["balance"]
    ops = [
        ("Списание", "Спам", "VK", 3),
        ("Списание", "Спам", "Telegram", 3),
        ("Списание", "Обработка комментария в автономном режиме", "VK", 8),
        ("Списание", "Спам", "MAX", 3),
        ("Списание", "Обработка комментария в автономном режиме", "MAX", 5),
        ("Пополнение", "Пополнение счёта", "—", 250000),
        ("Списание", "Обработка 1 отзыва", "2GIS", 50),
        ("Списание", "Жалоба", "Яндекс", 100),
    ]
    for idx, (action_type, operation_name, platform, amount) in enumerate(ops):
        when = now - timedelta(minutes=idx * 18)
        if action_type == "Пополнение":
            running_balance += amount
        else:
            running_balance -= amount
        balance_history.append({
            "updated_at": when,
            "action_type": action_type,
            "operation_name": operation_name,
            "platform": platform,
            "display_amount": amount,
            "current_balance": running_balance,
        })
    balance_history.sort(key=lambda x: x["updated_at"], reverse=True)

    settings = {
        "vk_autonomous": False,
        "vk_approve_positive": False,
        "vk_approve_neutral": True,
        "vk_approve_negative": True,
        "tg_autonomous": False,
        "tg_approve_positive": False,
        "tg_approve_neutral": True,
        "tg_approve_negative": True,
        "max_autonomous": False,
        "max_approve_positive": False,
        "max_approve_neutral": True,
        "max_approve_negative": True,
        "gis2_autonomous": False,
        "gis2_approve_positive": False,
        "gis2_approve_neutral": False,
        "gis2_approve_negative": True,
        "yandex_autonomous": False,
        "yandex_approve_positive": False,
        "yandex_approve_neutral": False,
        "yandex_approve_negative": True,
        "flamp_autonomous": False,
        "google_autonomous": False,
        "gis2_approve_report": True,
        "yandex_approve_report": False,
    }

    return {
        "analytics": analytics,
        "stream": {
            "all": all_tab,
            "comments": [x for x in stream_items if x["tab"] == "comments"],
            "reviews": [x for x in stream_items if x["tab"] == "reviews"],
            "complaints": [x for x in stream_items if x["tab"] == "complaints"],
        },
        "database": db_entries,
        "balance_history": balance_history,
        "settings": settings,
    }


billing_bp = Blueprint("billing", __name__)

@billing_bp.route("/mock/update-settings", methods=["GET", "POST"])
def update_settings():
    return redirect(url_for("index"))


balance_history_bp = Blueprint("balance_history", __name__)

@balance_history_bp.route("/mock/balance-history")
def show_history():
    return redirect(url_for("index"))


app = Flask(__name__)
app.register_blueprint(billing_bp)
app.register_blueprint(balance_history_bp)
app.config["TEMPLATES_AUTO_RELOAD"] = True


@app.context_processor
def inject_globals():
    config = SimpleNamespace(
        CLONE_NUMBER=1,
        BILLING_MIN_BALANCE=0,
        BILLING_COST_SPAM=3,
        BILLING_COST_COMMENT=5,
        BILLING_COST_REVIEW=50,
        BILLING_COST_COMPLAINT=100,
        BILLING_COST_DELETED_COMPLAINT=0,
    )
    current_user = SimpleNamespace(id="test")
    return {
        "config": config,
        "current_user": current_user,
        "static_url": lambda path: url_for("static", filename=path),
    }


@app.route("/")
def index():
    state = build_mock_state()
    totals = SimpleNamespace(total_deposit=3025996, total_withdrawal=670435)
    return render_template(
        "index.html",
        analytics=state["analytics"],
        stream=state["stream"],
        db_entries=state["database"],
        balance_history=state["balance_history"],
        totals=totals,
        balance=state["analytics"]["balance"],
        settings=state["settings"],
        overall_status="running",
        demo_state_json=json.dumps(state, default=str, ensure_ascii=False),
    )


if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=5055)
