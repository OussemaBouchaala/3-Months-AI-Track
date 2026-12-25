# Check the recording
**Topic:** parse the video's subtitles and measure length, speaking pace, filler words and dead air before publishing.

## Real example
Pace and fillers from a podcast transcript (different recording, same measures):

```python
import re
lines = [(0.0, 5.0, "So, um, today we talk about solar panels"), (5.5, 9.0, "and, um, whether they pay off in Tunisia."),
         (14.0, 17.0, "Basically yes, after six years.")]
words = sum(len(t.split()) for _, _, t in lines)
spoken = sum(e - s for s, e, _ in lines)
print(round(words / spoken * 60), "words per minute")
print("um:", sum(len(re.findall(r"\bum\b", t.lower())) for _, _, t in lines))
print("dead air:", [round(b[0] - a[1], 1) for a, b in zip(lines, lines[1:]) if b[0] - a[1] >= 3])
```

Five seconds of silence feels like forever in a video. It usually means you were waiting for the app: cut it in editing.

## On your project
Record at 1080p with OBS (free), upload the video to YouTube as unlisted, download its captions as `.srt`, and in a terminal: `python demo_qc.py demo.srt`. Cut or record again until it says it's ready.
