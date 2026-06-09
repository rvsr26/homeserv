from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer

_analyzer = SentimentIntensityAnalyzer()

def analyze_sentiment(text: str) -> dict:
    """
    Analyze sentiment of a review using VADER.
    Returns: { label: 'positive'|'neutral'|'negative', score: float, compound: float }
    """
    scores = _analyzer.polarity_scores(text)
    compound = scores['compound']

    if compound >= 0.05:
        label = 'positive'
    elif compound <= -0.05:
        label = 'negative'
    else:
        label = 'neutral'

    return {
        'label': label,
        'score': round(abs(compound), 4),
        'compound': round(compound, 4),
        'details': {
            'positive': scores['pos'],
            'negative': scores['neg'],
            'neutral': scores['neu'],
        }
    }


# Update: optimization and refinement