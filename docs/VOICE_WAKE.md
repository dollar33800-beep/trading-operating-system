# "Hey Ruoxi" (phase 1)

Flow: offline keyword spotting -> Android SpeechRecognizer (hi-IN) -> existing Ruoxi router/brain -> existing Ruoxi voice -> one follow-up.

## Licences
- sherpa-onnx 1.13.8: Apache-2.0 (https://github.com/k2-fsa/sherpa-onnx). ONNX Runtime inside it: MIT.
- Keyword model sherpa-onnx-kws-zipformer-gigaspeech-3.3M-2024-01-01: its model card says Apache-2.0.
  It was trained on GigaSpeech; check that dataset's terms before commercial distribution.
- judejulius/jarvis is GPL-3.0-only. No Jarvis source file is included here; it was consulted for which engine it uses.

## Tested (synthetic speech, desktop, not on a phone)
- 20 synthetic English speakers per phrase, medium sensitivity: Rooksy 17/20, Roxy 19/20, Roshee 16/20, Ru-shee 18/20.
- 0 false triggers on 100 short unrelated utterances.

## Not yet tested on a device
Background and screen-off behaviour, noise, echo/barge-in, Hindi/Hinglish recognition, battery, RAM, latency.

## Limits
- Wake word model is English. Command recognition depends on the phone's recogniser and may need network.
- Barge-in is by saying "Hey Ruoxi" or "stop", not by any speech.
- Not restarted after reboot.
