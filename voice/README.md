# The Bangla voice

Everything needed to read Bangla aloud on the student's own phone. No server is asked and nothing is sent anywhere.

| File | What it is | Licence |
| --- | --- | --- |
| `graph.onnx`, `w8.bin`, `w8.json` | The voice "bn/multi_low" of [Mimic 3](https://github.com/MycroftAI/mimic3-voices), 16 speakers, trained on Google's Bangla recordings ([OpenSLR 37](https://www.openslr.org/37/)) and the CMU Indic recordings. Changed for Porua: stored in a quarter of the space. | CC BY-SA 4.0, and the CMU licence for the CMU recordings. These changed files are shared under CC BY-SA 4.0 too. |
| `words.json` | How Bangla words are said, made from [Google's Bengali pronunciation dictionary](https://github.com/google/language-resources/tree/master/bn/data) by `tools/voice/build-words.mjs` | CC BY 4.0 |
| `ort*` | [ONNX Runtime Web](https://github.com/microsoft/onnxruntime), the program that runs the voice inside the browser | MIT |
