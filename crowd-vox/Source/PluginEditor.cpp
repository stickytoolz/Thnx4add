#include "PluginEditor.h"

namespace colours
{
const juce::Colour bg       { 0xff12131c };
const juce::Colour panel    { 0xff1d2030 };
const juce::Colour edge     { 0xff2c3148 };
const juce::Colour accent   { 0xffffb020 };
const juce::Colour accent2  { 0xffff5a3c };
const juce::Colour text     { 0xffe9e9f2 };
const juce::Colour dim      { 0xff8d92ad };
}

//==============================================================================
CrowdVoxLook::CrowdVoxLook()
{
    setColour(juce::Slider::textBoxTextColourId, colours::text);
    setColour(juce::Slider::textBoxOutlineColourId, juce::Colours::transparentBlack);
    setColour(juce::Label::textColourId, colours::dim);
    setColour(juce::ComboBox::backgroundColourId, colours::bg);
    setColour(juce::ComboBox::outlineColourId, colours::edge);
    setColour(juce::ComboBox::textColourId, colours::text);
    setColour(juce::ComboBox::arrowColourId, colours::accent);
    setColour(juce::PopupMenu::backgroundColourId, colours::panel);
    setColour(juce::PopupMenu::highlightedBackgroundColourId, colours::accent.withAlpha(0.3f));
    setColour(juce::PopupMenu::textColourId, colours::text);
    setColour(juce::ToggleButton::textColourId, colours::text);
    setColour(juce::ToggleButton::tickColourId, colours::accent);
    setColour(juce::ToggleButton::tickDisabledColourId, colours::dim);
}

void CrowdVoxLook::drawRotarySlider(juce::Graphics& g, int x, int y, int w, int h, float pos,
                                    float startAngle, float endAngle, juce::Slider&)
{
    const auto bounds = juce::Rectangle<int>(x, y, w, h).toFloat().reduced(6.0f);
    const float radius = juce::jmin(bounds.getWidth(), bounds.getHeight()) * 0.5f;
    const auto centre = bounds.getCentre();
    const float angle = startAngle + pos * (endAngle - startAngle);
    const float lineW = 5.0f;
    const float arcR = radius - lineW * 0.5f;

    juce::Path track;
    track.addCentredArc(centre.x, centre.y, arcR, arcR, 0.0f, startAngle, endAngle, true);
    g.setColour(colours::edge);
    g.strokePath(track, juce::PathStrokeType(lineW, juce::PathStrokeType::curved, juce::PathStrokeType::rounded));

    juce::Path value;
    value.addCentredArc(centre.x, centre.y, arcR, arcR, 0.0f, startAngle, angle, true);
    g.setGradientFill(juce::ColourGradient(colours::accent, centre.x - radius, centre.y,
                                           colours::accent2, centre.x + radius, centre.y, false));
    g.strokePath(value, juce::PathStrokeType(lineW, juce::PathStrokeType::curved, juce::PathStrokeType::rounded));

    const float knobR = radius - lineW - 4.0f;
    g.setColour(colours::panel.brighter(0.15f));
    g.fillEllipse(centre.x - knobR, centre.y - knobR, knobR * 2.0f, knobR * 2.0f);

    juce::Path pointer;
    pointer.addRoundedRectangle(-1.5f, -knobR + 3.0f, 3.0f, knobR * 0.5f, 1.5f);
    g.setColour(colours::text);
    g.fillPath(pointer, juce::AffineTransform::rotation(angle).translated(centre));
}

//==============================================================================
CrowdVoxEditor::CrowdVoxEditor(CrowdVoxProcessor& p)
    : AudioProcessorEditor(&p), processor(p)
{
    setLookAndFeel(&look);

    for (int i = 0; i < processor.getNumPrograms(); ++i)
        presetBox.addItem(processor.getProgramName(i), i + 1);
    presetBox.setTextWhenNothingSelected("Presets");
    presetBox.setSelectedId(processor.getCurrentProgram() + 1, juce::dontSendNotification);
    presetBox.onChange = [this]
    {
        const int idx = presetBox.getSelectedId() - 1;
        if (idx >= 0) processor.setCurrentProgram(idx);
    };
    addAndMakeVisible(presetBox);

    hearing.setJustificationType(juce::Justification::centredRight);
    hearing.setColour(juce::Label::textColourId, colours::accent);
    hearing.setFont(juce::FontOptions(15.0f, juce::Font::bold));
    addAndMakeVisible(hearing);

    // Harmony
    addChoice("key", "Key");
    addChoice("scale", "Scale");
    addChoice("parts", "Harmony");
    unisonAttachment = std::make_unique<ButtonAttachment>(processor.apvts, "unison", unisonButton);
    addAndMakeVisible(unisonButton);

    // Crowd
    addKnob("size", "Crowd Size");
    addKnob("spread", "Spread");
    addKnob("loose", "Looseness");
    addKnob("detune", "Detune");
    addKnob("variation", "Variety");

    // Venue
    addChoice("venue", "Venue");
    addKnob("room", "Room");
    addKnob("distance", "Distance");
    addKnob("lowcut", "Low Cut");
    addKnob("highcut", "High Cut");

    // Mix
    addKnob("lead", "Lead");
    addKnob("crowd", "Crowd");

    setSize(960, 430);
    startTimerHz(15);
}

CrowdVoxEditor::~CrowdVoxEditor()
{
    setLookAndFeel(nullptr);
}

CrowdVoxEditor::Knob& CrowdVoxEditor::addKnob(const juce::String& id, const juce::String& text)
{
    auto k = std::make_unique<Knob>();
    k->slider.setSliderStyle(juce::Slider::RotaryHorizontalVerticalDrag);
    k->slider.setTextBoxStyle(juce::Slider::TextBoxBelow, false, 80, 18);
    k->slider.setName(id);
    k->label.setText(text, juce::dontSendNotification);
    k->label.setJustificationType(juce::Justification::centred);
    k->attachment = std::make_unique<SliderAttachment>(processor.apvts, id, k->slider);
    addAndMakeVisible(k->slider);
    addAndMakeVisible(k->label);
    knobs.push_back(std::move(k));
    return *knobs.back();
}

CrowdVoxEditor::Choice& CrowdVoxEditor::addChoice(const juce::String& id, const juce::String& text)
{
    auto c = std::make_unique<Choice>();
    c->box.setName(id);
    if (auto* param = dynamic_cast<juce::AudioParameterChoice*>(processor.apvts.getParameter(id)))
        c->box.addItemList(param->choices, 1);
    c->label.setText(text, juce::dontSendNotification);
    c->attachment = std::make_unique<ComboAttachment>(processor.apvts, id, c->box);
    addAndMakeVisible(c->box);
    addAndMakeVisible(c->label);
    choices.push_back(std::move(c));
    return *choices.back();
}

void CrowdVoxEditor::timerCallback()
{
    const float m = processor.getDetectedMidi();
    if (m < 0.0f)
    {
        hearing.setText("Listening...", juce::dontSendNotification);
        return;
    }
    const int note = (int) std::round(m);
    const int cents = (int) std::round((m - (float) note) * 100.0f);
    hearing.setText("Hearing " + juce::MidiMessage::getMidiNoteName(note, true, true, 4)
                        + (cents >= 0 ? "  +" : "  ") + juce::String(cents) + " ct",
                    juce::dontSendNotification);
}

void CrowdVoxEditor::paint(juce::Graphics& g)
{
    g.fillAll(colours::bg);

    // Header
    g.setFont(juce::FontOptions(28.0f, juce::Font::bold));
    g.setGradientFill(juce::ColourGradient(colours::accent, 20.0f, 0.0f, colours::accent2, 220.0f, 0.0f, false));
    g.drawText("CROWD VOX", 20, 12, 260, 36, juce::Justification::centredLeft);
    g.setColour(colours::dim);
    g.setFont(juce::FontOptions(13.0f));
    g.drawText("backing vocals  -  harmony  -  stadium sing-along", 210, 12, 320, 36, juce::Justification::centredLeft);

    auto drawPanel = [&g](juce::Rectangle<int> r, const juce::String& title)
    {
        g.setColour(colours::panel);
        g.fillRoundedRectangle(r.toFloat(), 10.0f);
        g.setColour(colours::edge);
        g.drawRoundedRectangle(r.toFloat().reduced(0.5f), 10.0f, 1.0f);
        g.setColour(colours::accent);
        g.setFont(juce::FontOptions(13.0f, juce::Font::bold));
        g.drawText(title, r.getX() + 14, r.getY() + 8, r.getWidth() - 28, 18, juce::Justification::centredLeft);
    };

    drawPanel(harmonyArea, "HARMONY");
    drawPanel(crowdArea, "CROWD");
    drawPanel(venueArea, "VENUE");
    drawPanel(mixArea, "MIX");

    g.setColour(colours::dim);
    g.setFont(juce::FontOptions(12.0f));
    g.drawFittedText("Every voice is made from your own vocal, so the crowd always sings your words. "
                     "Set Key and Scale to the song for harmony parts.",
                     harmonyArea.getX() + 14, harmonyArea.getBottom() - 72, harmonyArea.getWidth() - 28, 60,
                     juce::Justification::topLeft, 4);
}

void CrowdVoxEditor::resized()
{
    auto findKnob = [this](const juce::String& id) -> Knob&
    {
        for (auto& k : knobs) if (k->slider.getName() == id) return *k;
        jassertfalse;
        return *knobs.front();
    };
    auto findChoice = [this](const juce::String& id) -> Choice&
    {
        for (auto& c : choices) if (c->box.getName() == id) return *c;
        jassertfalse;
        return *choices.front();
    };

    auto placeKnob = [&](const juce::String& id, juce::Rectangle<int> r)
    {
        auto& k = findKnob(id);
        k.label.setBounds(r.removeFromTop(18));
        k.slider.setBounds(r);
    };
    auto placeChoice = [&](const juce::String& id, juce::Rectangle<int> r)
    {
        auto& c = findChoice(id);
        c.label.setBounds(r.removeFromLeft(62));
        c.box.setBounds(r.reduced(0, 2));
    };

    auto area = getLocalBounds().reduced(16);
    auto header = area.removeFromTop(44);
    hearing.setBounds(header.removeFromRight(190));
    header.removeFromRight(10);
    presetBox.setBounds(header.removeFromRight(240).reduced(0, 8));

    area.removeFromTop(10);
    const int gap = 12;
    harmonyArea = area.removeFromLeft(250);  area.removeFromLeft(gap);
    mixArea = area.removeFromRight(110);     area.removeFromRight(gap);
    crowdArea = area.removeFromLeft(300);    area.removeFromLeft(gap);
    venueArea = area;

    // Harmony: stacked choices
    {
        auto r = harmonyArea.reduced(14).withTrimmedTop(26);
        placeChoice("key", r.removeFromTop(30));   r.removeFromTop(8);
        placeChoice("scale", r.removeFromTop(30)); r.removeFromTop(8);
        placeChoice("parts", r.removeFromTop(30)); r.removeFromTop(10);
        unisonButton.setBounds(r.removeFromTop(26));
    }

    const int knobW = 92, knobH = 120;

    // Crowd: 3 + 2 knobs
    {
        auto r = crowdArea.reduced(10).withTrimmedTop(26);
        auto row1 = r.removeFromTop(knobH);
        const juce::StringArray top { "size", "spread", "loose" };
        for (auto& id : top) placeKnob(id, row1.removeFromLeft(knobW).reduced(2));
        r.removeFromTop(6);
        auto row2 = r.removeFromTop(knobH).withSizeKeepingCentre(knobW * 2, knobH);
        placeKnob("detune", row2.removeFromLeft(knobW).reduced(2));
        placeKnob("variation", row2.removeFromLeft(knobW).reduced(2));
    }

    // Venue: choice + 2x2 knobs
    {
        auto r = venueArea.reduced(14).withTrimmedTop(26);
        placeChoice("venue", r.removeFromTop(30).withWidth(juce::jmin(r.getWidth(), 220)));
        r.removeFromTop(8);
        auto grid = r.withSizeKeepingCentre(knobW * 2, knobH * 2 - 30);
        auto row1 = grid.removeFromTop(grid.getHeight() / 2);
        placeKnob("room", row1.removeFromLeft(knobW).reduced(2));
        placeKnob("distance", row1.removeFromLeft(knobW).reduced(2));
        placeKnob("lowcut", grid.removeFromLeft(knobW).reduced(2));
        placeKnob("highcut", grid.removeFromLeft(knobW).reduced(2));
    }

    // Mix
    {
        auto r = mixArea.reduced(8).withTrimmedTop(26);
        placeKnob("lead", r.removeFromTop(knobH).reduced(2));
        r.removeFromTop(6);
        placeKnob("crowd", r.removeFromTop(knobH).reduced(2));
    }
}
