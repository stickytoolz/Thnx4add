#pragma once

#include <juce_audio_processors/juce_audio_processors.h>
#include "PluginProcessor.h"

class CrowdVoxLook : public juce::LookAndFeel_V4
{
public:
    CrowdVoxLook();
    void drawRotarySlider(juce::Graphics&, int x, int y, int w, int h, float pos,
                          float startAngle, float endAngle, juce::Slider&) override;
    void drawLinearSlider(juce::Graphics&, int x, int y, int w, int h, float pos, float minPos, float maxPos,
                          juce::Slider::SliderStyle, juce::Slider&) override;
};

// Top-down view of the crowd: every dot is a singer. Drag them around;
// left/right is pan, up the stage is further away. Double-click to reset.
class StageView : public juce::Component, private juce::Timer
{
public:
    explicit StageView(CrowdVoxProcessor&);
    void paint(juce::Graphics&) override;
    void mouseDown(const juce::MouseEvent&) override;
    void mouseDrag(const juce::MouseEvent&) override;
    void mouseUp(const juce::MouseEvent&) override { dragging = -1; }
    void mouseDoubleClick(const juce::MouseEvent&) override;

private:
    void timerCallback() override { repaint(); }
    juce::Rectangle<float> floorArea() const;
    juce::Point<float> toScreen(float x, float y) const;
    int findSinger(juce::Point<float>) const;

    CrowdVoxProcessor& processor;
    int dragging = -1;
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
    Knob& addKnob(const juce::String& id, const juce::String& text, bool vertical = false);
    Choice& addChoice(const juce::String& id, const juce::String& text);
    Knob& knob(const juce::String& id);
    Choice& choice(const juce::String& id);

    CrowdVoxProcessor& processor;
    CrowdVoxLook look;

    std::vector<std::unique_ptr<Knob>> knobs;
    std::vector<std::unique_ptr<Choice>> choices;

    juce::ComboBox presetBox;
    juce::ToggleButton melodyButton { "Crowd sings my melody" };
    std::unique_ptr<ButtonAttachment> melodyAttachment;
    juce::Label hearing;
    StageView stage;

    juce::Rectangle<int> harmonyArea, singersArea, stageArea, humanArea, spaceArea, mixArea;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(CrowdVoxEditor)
};
