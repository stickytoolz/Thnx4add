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

// Draws a titled, rounded panel.
void drawPanel(juce::Graphics&, juce::Rectangle<int>, const juce::String& title);

//==============================================================================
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

//==============================================================================
// The live effect: every control of the real-time crowd.
class LivePage : public juce::Component
{
public:
    explicit LivePage(CrowdVoxProcessor&);
    void paint(juce::Graphics&) override;
    void resized() override;

private:
    using SliderAttachment = juce::AudioProcessorValueTreeState::SliderAttachment;
    using ComboAttachment = juce::AudioProcessorValueTreeState::ComboBoxAttachment;
    using ButtonAttachment = juce::AudioProcessorValueTreeState::ButtonAttachment;

    struct Knob { juce::Slider slider; juce::Label label; std::unique_ptr<SliderAttachment> attachment; };
    struct Choice { juce::ComboBox box; juce::Label label; std::unique_ptr<ComboAttachment> attachment; };

    Knob& addKnob(const juce::String& id, const juce::String& text, bool vertical = false);
    Choice& addChoice(const juce::String& id, const juce::String& text);
    Knob& knob(const juce::String& id);
    Choice& choice(const juce::String& id);

    CrowdVoxProcessor& processor;
    std::vector<std::unique_ptr<Knob>> knobs;
    std::vector<std::unique_ptr<Choice>> choices;
    juce::ToggleButton melodyButton { "Crowd sings my melody" };
    std::unique_ptr<ButtonAttachment> melodyAttachment;
    StageView stage;

    juce::Rectangle<int> harmonyArea, singersArea, stageArea, humanArea, spaceArea, mixArea;
};

//==============================================================================
// List of rendered stems; drag a row (or "all") into FL Studio.
class StemList : public juce::Component
{
public:
    void setFiles(const juce::Array<juce::File>& f) { if (f != files) { files = f; repaint(); } }
    void paint(juce::Graphics&) override;
    void mouseDown(const juce::MouseEvent&) override;
    void mouseDrag(const juce::MouseEvent&) override;
    void mouseUp(const juce::MouseEvent&) override { pressed = -2; }

private:
    juce::Rectangle<int> rowBounds(int i) const;
    juce::Rectangle<int> allBounds() const;
    juce::Array<juce::File> files;
    int pressed = -2;   // -1 = "all", -2 = nothing
    bool dragStarted = false;
};

// I AM CHOIR-style workflow: vocal in, choose a choir, get separate stems out.
class StemsPage : public juce::Component, public juce::FileDragAndDropTarget, private juce::Timer
{
public:
    explicit StemsPage(CrowdVoxProcessor&);
    void paint(juce::Graphics&) override;
    void resized() override;

    bool isInterestedInFileDrag(const juce::StringArray&) override { return true; }
    void fileDragEnter(const juce::StringArray&, int, int) override { dragOver = true; repaint(); }
    void fileDragExit(const juce::StringArray&) override { dragOver = false; repaint(); }
    void filesDropped(const juce::StringArray& files, int, int) override;

private:
    void timerCallback() override;
    void loadFile(const juce::File&);
    void addLabel(juce::Label&, const juce::String&);

    CrowdVoxProcessor& processor;

    juce::TextButton browseButton { "Browse..." }, captureButton { "Capture from track" };
    juce::Label sourceLabel, captureHint;

    juce::ComboBox modelBox, micBox, keyBox, scaleBox, voiceBox;
    juce::Label modelLabel, micLabel, keyLabel, scaleLabel, voiceLabel, singersLabel;
    std::unique_ptr<juce::AudioProcessorValueTreeState::ComboBoxAttachment> keyAtt, scaleAtt, voiceAtt;
    juce::Slider singersSlider;
    juce::ToggleButton roomToggle { "Add the room (reverb)" }, stereoToggle { "Stereo stems" };

    juce::OwnedArray<juce::ToggleButton> layerToggles;

    juce::TextButton createButton { "CREATE VOCALS" }, cancelButton { "Stop" }, openFolderButton { "Open stems folder" };
    double progressValue = 0.0;
    juce::ProgressBar progressBar { progressValue };
    juce::Label statusLabel;
    StemList stemList;

    std::unique_ptr<juce::FileChooser> chooser;
    bool dragOver = false;
    juce::Rectangle<int> vocalArea, choirArea, layersArea, stemsArea, dropZone;
};

//==============================================================================
class CrowdVoxEditor : public juce::AudioProcessorEditor, private juce::Timer
{
public:
    explicit CrowdVoxEditor(CrowdVoxProcessor&);
    ~CrowdVoxEditor() override;

    void paint(juce::Graphics&) override;
    void resized() override;

private:
    void timerCallback() override;
    void showPage(int page);

    CrowdVoxProcessor& processor;
    CrowdVoxLook look;

    juce::TextButton liveTab { "LIVE CROWD" }, stemsTab { "CREATE STEMS" };
    juce::ComboBox presetBox;
    juce::Label hearing;
    LivePage livePage;
    StemsPage stemsPage;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR(CrowdVoxEditor)
};
