// Renders a vocal into separate choir stems (one WAV per layer) on a background thread.
#pragma once

#include <juce_audio_formats/juce_audio_formats.h>
#include "CrowdEngine.h"
#include "Presets.h"

namespace crowdvox
{

class StemRenderer : private juce::Thread
{
public:
    struct Job
    {
        juce::AudioBuffer<float> source;
        double sampleRate = 44100.0;
        juce::String name;
        std::vector<std::pair<juce::String, Settings>> stems;   // file label, settings
        bool stereo = true;
        juce::File folder;
    };

    StemRenderer() : juce::Thread("Crowd Vox stems") {}
    ~StemRenderer() override { stopThread(15000); }

    bool start(Job&& newJob)
    {
        if (isThreadRunning()) return false;
        job = std::move(newJob);
        {
            const juce::ScopedLock sl(lock);
            results.clear();
            status = "Starting...";
        }
        progress.store(0.0f);
        startThread();
        return true;
    }

    void cancel() { signalThreadShouldExit(); }
    bool isBusy() const { return isThreadRunning(); }
    float getProgress() const { return progress.load(); }

    juce::Array<juce::File> getResults() const { const juce::ScopedLock sl(lock); return results; }
    juce::String getStatus() const { const juce::ScopedLock sl(lock); return status; }

    // Renders one stem synchronously (also used by the tests).
    static juce::AudioBuffer<float> renderStem(const juce::AudioBuffer<float>& source, double sampleRate,
                                               const Settings& settings, const std::function<bool(float)>& onProgress = {})
    {
        auto engine = std::make_unique<CrowdEngine>();
        constexpr int block = 1024;
        engine->setSettings(settings);
        engine->prepare(sampleRate, block);
        const int latency = engine->getLatencySamples();
        const int length = source.getNumSamples();
        const int tail = (int) (sampleRate * (settings.room > 0.0f ? 4.0 : 0.5));
        const int total = length + latency + tail;

        juce::AudioBuffer<float> work(2, block), out(2, length + tail);
        out.clear();
        juce::ScopedNoDenormals noDenormals;

        for (int pos = 0; pos < total; pos += block)
        {
            const int n = juce::jmin(block, total - pos);
            work.clear();
            for (int ch = 0; ch < 2; ++ch)
            {
                const int srcCh = juce::jmin(ch, source.getNumChannels() - 1);
                const int avail = juce::jlimit(0, n, length - pos);
                if (avail > 0) work.copyFrom(ch, 0, source, srcCh, pos, avail);
            }
            juce::AudioBuffer<float> view(work.getArrayOfWritePointers(), 2, 0, n);
            engine->process(view, 2);

            // Drop the plugin latency so the stem lines up with the vocal.
            for (int i = 0; i < n; ++i)
            {
                const int dst = pos + i - latency;
                if (dst >= 0 && dst < out.getNumSamples())
                    for (int ch = 0; ch < 2; ++ch)
                        out.setSample(ch, dst, work.getSample(ch, i));
            }
            if (onProgress && ! onProgress((float) (pos + n) / (float) total))
                return {};
        }

        // Keep it out of the red.
        const float peak = out.getMagnitude(0, out.getNumSamples());
        if (peak > 0.97f) out.applyGain(0.97f / peak);
        return out;
    }

private:
    void run() override
    {
        job.folder.createDirectory();
        const int count = (int) job.stems.size();

        for (int i = 0; i < count && ! threadShouldExit(); ++i)
        {
            const auto& [label, settings] = job.stems[(size_t) i];
            setStatus("Singing " + label + " (" + juce::String(i + 1) + " of " + juce::String(count) + ")...");

            auto audio = renderStem(job.source, job.sampleRate, settings, [this, i, count](float p)
            {
                progress.store(((float) i + p) / (float) count);
                return ! threadShouldExit();
            });
            if (threadShouldExit() || audio.getNumSamples() == 0) break;

            if (! job.stereo)
            {
                audio.addFrom(0, 0, audio, 1, 0, audio.getNumSamples());
                audio.applyGain(0, 0, audio.getNumSamples(), 0.5f);
                audio.setSize(1, audio.getNumSamples(), true);
            }

            const auto file = job.folder.getChildFile(juce::File::createLegalFileName(job.name + " - " + label + ".wav"));
            if (writeWav(audio, file, job.sampleRate))
            {
                const juce::ScopedLock sl(lock);
                results.add(file);
            }
        }

        progress.store(1.0f);
        setStatus(threadShouldExit() ? "Stopped." : "Done! Drag the stems into FL Studio.");
    }

    static bool writeWav(const juce::AudioBuffer<float>& audio, const juce::File& file, double sampleRate)
    {
        file.deleteFile();
        juce::WavAudioFormat wav;
        std::unique_ptr<juce::OutputStream> stream(file.createOutputStream().release());
        if (stream == nullptr) return false;
        if (auto* w = wav.createWriterFor(stream.get(), sampleRate, (unsigned) audio.getNumChannels(), 24, {}, 0))
        {
            stream.release();
            std::unique_ptr<juce::AudioFormatWriter> writer(w);
            return writer->writeFromAudioSampleBuffer(audio, 0, audio.getNumSamples());
        }
        return false;
    }

    void setStatus(const juce::String& s) { const juce::ScopedLock sl(lock); status = s; }

    Job job;
    std::atomic<float> progress { 0.0f };
    juce::CriticalSection lock;
    juce::Array<juce::File> results;
    juce::String status;
};

} // namespace crowdvox
