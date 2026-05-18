import sys
import json
from textblob import TextBlob
import spacy

nlp = spacy.load("en_core_web_sm")

def analyze_sentiment_and_entities(text):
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

    doc = nlp(text)
    entities = []

    
    for token in doc:
        if token.pos_ == "PRON" and token.text.lower() != "it":
            entities.append({"text": token.text.capitalize(), "type": "person"})

    
    lower = text.lower()
    sports = ["cricket", "football", "soccer", "tennis", "badminton", "hockey", 
              "basketball", "baseball", "volleyball", "golf", "kabaddi", "boxing"]
    for sport in sports:
        if sport in lower:
            entities.append({"text": sport.capitalize(), "type": "game"})

    
    seen = set()
    unique = []
    for e in entities:
        key = (e["text"].lower(), e["type"].lower())
        if key not in seen:
            seen.add(key)
            unique.append(e)

    return {
        "sentiment": sentiment,
        "polarity": round(polarity, 1),
        "entities": unique
    }


FUNCTIONS = {
    "analyze_sentiment_and_entities": analyze_sentiment_and_entities,
}

if __name__ == "__main__":
    while True:
        try:
            line = input().strip()
            if not line: continue
            msg = json.loads(line)
            req_id = msg.get("id")
            method = msg.get("method")
            params = msg.get("params", {})

            result = FUNCTIONS[method](**params)
            resp = {"id": req_id, "status": "success", "result": result}

            sys.stdout.buffer.write((json.dumps(resp) + '\0').encode('utf-8'))
            sys.stdout.buffer.flush()

        except Exception:
            pass