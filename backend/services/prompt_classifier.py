PERSON_KEYWORDS = {
    "person",
    "people",
    "man",
    "woman",
    "girl",
    "boy",
    "kid",
    "child",
    "elderly",
    "elder",
    "human",
    "face",
    "portrait",
}

NEGATION_PHRASES = {
    "no person",
    "without people",
    "no human",
    "empty street",
}


def classify_prompt(prompt: str) -> str:
    normalized = prompt.lower()

    if any(phrase in normalized for phrase in NEGATION_PHRASES):
        return "NO_PERSON"

    words = {word.strip(".,!?;:()[]{}\"'").lower() for word in normalized.split()}
    if words.intersection(PERSON_KEYWORDS):
        return "PERSON"

    return "NO_PERSON"
