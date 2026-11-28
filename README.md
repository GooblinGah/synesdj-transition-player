# SynesDJ transition room

A static listening page for three transition experiments. Choose a track pair and switch between the stem-controlled mix and an equal-power crossfade at the same playback position.

The four synchronized waveforms show vocal, drum, bass, and other activity estimated by Demucs from each finished recording. Each point represents 40 ms of RMS level on a common logarithmic scale. The shaded interval is the four-bar overlap. Ticks show the measured beats, tall lines mark bars, and the orange line marks the drum handoff in the stem mix. Both versions use the same pitch-preserving tempo adjustment.

Serve the repository root with `python3 -m http.server 8080` or open the published GitHub Pages site.

The blind diffusion test at `ab.html` compares two models on four fixed transitions, including Michael Jackson’s *Off the Wall* into Madonna’s *Vogue (Edit)*. A fifth trial compares two training-set sizes using automatically selected cues for *Off the Wall* into *Vogue*. Playback uses one Web Audio clock for both versions. A/B labels are randomized per pair on page load. The reveal and preferences stay in browser memory. Aggregate held-out results are in [the benchmark](blind/benchmark.json).

A sixth trial compares supervised and GAN fine-tuning on the same automatic cues after training on 128 Free Music Archive recordings. Both models share the selected base checkpoint. The player reveals their identities after a vote.
