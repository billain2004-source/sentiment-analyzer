import sys
import json
from textblob import TextBlob

def analyze_sentiment(text):
    if not text:
        return {"error": "No text provided"}
    blob = TextBlob(str(text))
    polarity = blob.sentiment.polarity
    if polarity > 0.05:
        sentiment = "Positive"
    elif polarity < -0.05:
        sentiment = "Negative"
    else:
        sentiment = "Neutral"
    return {
        "sentiment": sentiment,
        "polarity": round(polarity, 3),
        "subjectivity": round(blob.sentiment.subjectivity, 3)
    }

FUNCTIONS = {
    "analyze_sentiment": analyze_sentiment,
}

if __name__ == "__main__":
    while True:
        try:
            line = input().strip()
            if not line:
                continue
            msg = json.loads(line)
            req_id = msg.get("id")
            method = msg.get("method")
            params = msg.get("params", {})

            if method not in FUNCTIONS:
                resp = {"id": req_id, "status": "error", "error": "Unknown method"}
            else:
                result = FUNCTIONS[method](**params)
                resp = {"id": req_id, "status": "success", "result": result}

            sys.stdout.buffer.write((json.dumps(resp) + '\0').encode('utf-8'))
            sys.stdout.buffer.flush()

        except Exception:
            pass