#pragma once

#include <juce_audio_processors/juce_audio_processors.h>
#include "PluginProcessor.h"

class CrowdVoxLook : public juce::LookAndFeel_V4
{
public:
    CrowdVoxLook();
    void drawRotarySlider(juce::Graphics&, int x, int y, int w, int h, float pos,
                          float startAngle, float endAngle, juce::Slider&) override;
};

class CrowdVoxEditor : public juce::AudioProcessorEditor, private juce::Timer
{
public:
    explicit CrowdVoxEditor(CrowdVoxProcessor&);
    ~CrowdVoxEditor() override;

    void paint(juce::Graphics&) override;
    void resized() override;

private:
    using SliderAttachment = juce::AudioProcessorValueTreeState::SliderAttachment;
    using ComboAttachment = juce::AudioProcessorValueTreeState::ComboBoxAttachment;
    using ButtonAttachment = juce::AudioProcessorValueTreeState::ButtonAttachment;

    struct Knob
    {
        juce::Slider slider;
        juce::Label label;
        std::unique_ptr<SliderAttachment> attachment;
    };

    struct Choice
    {
        juce::ComboBox box;
        juce::Label label;
        std::unique_ptr<ComboAttachment> attachment;
    };

    void timerCallback() override;
    Knob& addKnob(const juce::String& id, const juce::String& text);
    Choice& addChoice(const juce::String& id, const juce::String& text);

    CrowdVoxProcessor& processor;
    CrowdVoxLook look;

    std::vector<std::unique_ptr<Knob>> knobs;
    std::vector<std::unique_ptr<Choice>> choices;

    juce::ComboBox presetBox;
    juce::ToggleButton unisonButton { "Sing my melody too" };
    std::unique_ptr<ButtonAttachment> unisonAttachment;
    juce::Label hearing;

    juce::Rectangle<int> harmonyArea, crowdArea, venueArea, mixArea;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(CrowdVoxEditor)
};
