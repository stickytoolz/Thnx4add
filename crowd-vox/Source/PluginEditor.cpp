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

// One colour per section: Like Me, Soprano, Alto, Tenor, Baritone, Bass.
const juce::Colour section[crowdvox::kNumSections] {
    juce::Colour(0xffe9e9f2), juce::Colour(0xffff6fae), juce::Colour(0xffff9f43),
    juce::Colour(0xffffd23f), juce::Colour(0xff3dd6c6), juce::Colour(0xff4d8dff)
};
}

//==============================================================================
CrowdVoxLook::CrowdVoxLook()
{
    setColour(juce::Slider::textBoxTextColourId, colours::text);
    setColour(juce::Slider::textBoxOutlineColourId, juce::Colours::transparentBlack);
    setColour(juce::Slider::textBoxBackgroundColourId, juce::Colours::transparentBlack);
    setColour(juce::Label::textColourId, colours::dim);
    setColour(juce::Label::outlineColourId, juce::Colours::transparentBlack);
    setColour(juce::Label::outlineWhenEditingColourId, colours::accent);
    setColour(juce::TextEditor::outlineColourId, juce::Colours::transparentBlack);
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
    const auto bounds = juce::Rectangle<int>(x, y, w, h).toFloat().reduced(4.0f);
    const float radius = juce::jmin(bounds.getWidth(), bounds.getHeight()) * 0.5f;
    const auto centre = bounds.getCentre();
    const float angle = startAngle + pos * (endAngle - startAngle);
    const float lineW = 4.5f;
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

void CrowdVoxLook::drawLinearSlider(juce::Graphics& g, int x, int y, int w, int h, float pos, float, float,
                                    juce::Slider::SliderStyle style, juce::Slider& s)
{
    if (style != juce::Slider::LinearVertical)
    {
        LookAndFeel_V4::drawLinearSlider(g, x, y, w, h, pos, 0, 0, style, s);
        return;
    }
    const auto colour = s.findColour(juce::Slider::trackColourId);
    const float cx = (float) x + (float) w * 0.5f;
    const float top = (float) y + 4.0f, bottom = (float) (y + h) - 4.0f;
    g.setColour(colours::edge);
    g.fillRoundedRectangle(cx - 4.0f, top, 8.0f, bottom - top, 4.0f);
    g.setColour(colour);
    g.fillRoundedRectangle(cx - 4.0f, pos, 8.0f, bottom - pos, 4.0f);
    g.setColour(colours::text);
    g.fillRoundedRectangle(cx - 11.0f, pos - 4.0f, 22.0f, 8.0f, 3.0f);
}

//==============================================================================
StageView::StageView(CrowdVoxProcessor& p) : processor(p)
{
    startTimerHz(15);
}

juce::Rectangle<float> StageView::floorArea() const
{
    return getLocalBounds().toFloat().reduced(14.0f, 12.0f).withTrimmedBottom(16.0f);
}

juce::Point<float> StageView::toScreen(float x, float y) const
{
    const auto f = floorArea();
    const float w = juce::jmax(0.02f, processor.getWidth());
    // Perspective: the back row is narrower than the front.
    const float rowWidth = 0.55f + 0.45f * (1.0f - y);
    return { f.getCentreX() + x * w * rowWidth * f.getWidth() * 0.5f,
             f.getBottom() - y * f.getHeight() };
}

int StageView::findSinger(juce::Point<float> p) const
{
    const int size = processor.getCrowdSize();
    auto& e = processor.getEngine();
    int best = -1;
    float bestDist = 14.0f;
    for (int i = 0; i < size; ++i)
    {
        const float d = toScreen(e.stageX[(size_t) i].load(), e.stageY[(size_t) i].load()).getDistanceFrom(p);
        if (d < bestDist) { bestDist = d; best = i; }
    }
    return best;
}

void StageView::paint(juce::Graphics& g)
{
    const auto f = floorArea();

    juce::Path floor;
    floor.startNewSubPath(f.getCentreX() - f.getWidth() * 0.275f, f.getY());
    floor.lineTo(f.getCentreX() + f.getWidth() * 0.275f, f.getY());
    floor.lineTo(f.getRight(), f.getBottom());
    floor.lineTo(f.getX(), f.getBottom());
    floor.closeSubPath();
    g.setColour(colours::bg);
    g.fillPath(floor);
    g.setColour(colours::edge);
    g.strokePath(floor, juce::PathStrokeType(1.0f));

    g.setFont(juce::FontOptions(11.0f));
    g.setColour(colours::dim);
    g.drawText("BACK", f.withHeight(14.0f).translated(0, 2), juce::Justification::centred);
    g.drawText("FRONT (you)", f.withY(f.getBottom() + 2).withHeight(14.0f), juce::Justification::centred);

    const int size = processor.getCrowdSize();
    auto& e = processor.getEngine();

    // Draw the back rows first so the front singers sit on top.
    std::vector<int> order((size_t) size);
    for (int i = 0; i < size; ++i) order[(size_t) i] = i;
    std::sort(order.begin(), order.end(), [&e](int a, int b) { return e.stageY[(size_t) a].load() > e.stageY[(size_t) b].load(); });

    for (int i : order)
    {
        const float y = e.stageY[(size_t) i].load();
        const auto p = toScreen(e.stageX[(size_t) i].load(), y);
        const float r = 4.0f + 4.0f * (1.0f - y);
        const int sec = juce::jlimit(0, crowdvox::kNumSections - 1, e.singerSection[(size_t) i].load());
        g.setColour(colours::section[sec].withAlpha(i == dragging ? 1.0f : 0.85f));
        g.fillEllipse(p.x - r, p.y - r, r * 2.0f, r * 2.0f);
        if (i == dragging)
        {
            g.setColour(colours::text);
            g.drawEllipse(p.x - r - 2, p.y - r - 2, r * 2 + 4, r * 2 + 4, 1.5f);
        }
    }
}

void StageView::mouseDown(const juce::MouseEvent& ev)
{
    dragging = findSinger(ev.position);
}

void StageView::mouseDrag(const juce::MouseEvent& ev)
{
    if (dragging < 0) return;
    const auto f = floorArea();
    const float y = juce::jlimit(0.0f, 1.0f, (f.getBottom() - ev.position.y) / f.getHeight());
    const float w = juce::jmax(0.02f, processor.getWidth());
    const float rowWidth = 0.55f + 0.45f * (1.0f - y);
    const float x = juce::jlimit(-1.0f, 1.0f, (ev.position.x - f.getCentreX()) / (w * rowWidth * f.getWidth() * 0.5f));
    processor.getEngine().stageX[(size_t) dragging].store(x);
    processor.getEngine().stageY[(size_t) dragging].store(y);
    repaint();
}

void StageView::mouseDoubleClick(const juce::MouseEvent&)
{
    processor.resetStage();
    repaint();
}

//==============================================================================
CrowdVoxEditor::CrowdVoxEditor(CrowdVoxProcessor& p)
    : AudioProcessorEditor(&p), processor(p), stage(p)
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
    addChoice("source", "My voice");
    addChoice("register", "Octaves");
    addChoice("parts", "Harmony");
    melodyAttachment = std::make_unique<ButtonAttachment>(processor.apvts, "melody", melodyButton);
    addAndMakeVisible(melodyButton);

    // Who's singing
    for (int i = 0; i < crowdvox::kNumSections; ++i)
    {
        auto& k = addKnob(CrowdVoxProcessor::sectionParamIds[i], crowdvox::sections()[(size_t) i].name, true);
        k.slider.setColour(juce::Slider::trackColourId, colours::section[i]);
        k.label.setColour(juce::Label::textColourId, colours::section[i]);
    }
    addKnob("size", "Singers");

    addAndMakeVisible(stage);

    // Humanize
    addKnob("timing", "Timing");
    addKnob("pitch", "Pitch");
    addKnob("vibrato", "Vibrato");
    addKnob("dynamics", "Dynamics");
    addKnob("variety", "Variety");

    // Space
    addChoice("venue", "Venue");
    addKnob("width", "Width");
    addKnob("distance", "Distance");
    addKnob("room", "Room");
    addKnob("lowcut", "Low Cut");
    addKnob("highcut", "High Cut");

    // Mix
    addKnob("lead", "Lead");
    addKnob("crowd", "Crowd");

    setSize(1100, 640);
    startTimerHz(15);
}

CrowdVoxEditor::~CrowdVoxEditor()
{
    setLookAndFeel(nullptr);
}

CrowdVoxEditor::Knob& CrowdVoxEditor::addKnob(const juce::String& id, const juce::String& text, bool vertical)
{
    auto k = std::make_unique<Knob>();
    k->slider.setSliderStyle(vertical ? juce::Slider::LinearVertical : juce::Slider::RotaryHorizontalVerticalDrag);
    k->slider.setTextBoxStyle(juce::Slider::TextBoxBelow, false, 70, 18);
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

CrowdVoxEditor::Knob& CrowdVoxEditor::knob(const juce::String& id)
{
    for (auto& k : knobs) if (k->slider.getName() == id) return *k;
    jassertfalse;
    return *knobs.front();
}

CrowdVoxEditor::Choice& CrowdVoxEditor::choice(const juce::String& id)
{
    for (auto& c : choices) if (c->box.getName() == id) return *c;
    jassertfalse;
    return *choices.front();
}

void CrowdVoxEditor::timerCallback()
{
    const float m = processor.getEngine().getDetectedMidi();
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

    g.setFont(juce::FontOptions(28.0f, juce::Font::bold));
    g.setGradientFill(juce::ColourGradient(colours::accent, 20.0f, 0.0f, colours::accent2, 220.0f, 0.0f, false));
    g.drawText("CROWD VOX", 20, 12, 260, 36, juce::Justification::centredLeft);
    g.setColour(colours::dim);
    g.setFont(juce::FontOptions(13.0f));
    g.drawText("one vocal in - a whole crowd singing your words out", 210, 12, 360, 36, juce::Justification::centredLeft);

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
    drawPanel(singersArea, "WHO'S SINGING");
    drawPanel(stageArea, "STAGE");
    drawPanel(humanArea, "HUMANIZE");
    drawPanel(spaceArea, "SPACE");
    drawPanel(mixArea, "MIX");
}

void CrowdVoxEditor::resized()
{
    auto placeKnob = [&](const juce::String& id, juce::Rectangle<int> r)
    {
        auto& k = knob(id);
        k.label.setBounds(r.removeFromTop(18));
        k.slider.setBounds(r);
    };
    auto placeChoice = [&](const juce::String& id, juce::Rectangle<int> r)
    {
        auto& c = choice(id);
        c.label.setBounds(r.removeFromLeft(70));
        c.box.setBounds(r.reduced(0, 2));
    };

    auto area = getLocalBounds().reduced(16);
    auto header = area.removeFromTop(44);
    hearing.setBounds(header.removeFromRight(190));
    header.removeFromRight(10);
    presetBox.setBounds(header.removeFromRight(260).reduced(0, 8));
    area.removeFromTop(10);

    const int gap = 12;
    auto row1 = area.removeFromTop(300);
    area.removeFromTop(gap);
    auto row2 = area;

    harmonyArea = row1.removeFromLeft(290);  row1.removeFromLeft(gap);
    singersArea = row1.removeFromLeft(440);  row1.removeFromLeft(gap);
    stageArea = row1;

    mixArea = row2.removeFromRight(120);     row2.removeFromRight(gap);
    humanArea = row2.removeFromLeft(460);    row2.removeFromLeft(gap);
    spaceArea = row2;

    {
        auto r = harmonyArea.reduced(14).withTrimmedTop(26);
        for (auto id : { "key", "scale", "source", "register", "parts" })
        {
            placeChoice(id, r.removeFromTop(30));
            r.removeFromTop(8);
        }
        melodyButton.setBounds(r.removeFromTop(26));
    }

    {
        auto r = singersArea.reduced(10).withTrimmedTop(26);
        auto sizeArea = r.removeFromRight(90);
        placeKnob("size", sizeArea.withSizeKeepingCentre(86, 110));
        const int w = r.getWidth() / crowdvox::kNumSections;
        for (int i = 0; i < crowdvox::kNumSections; ++i)
            placeKnob(CrowdVoxProcessor::sectionParamIds[i], r.removeFromLeft(w).reduced(1, 0));
    }

    stage.setBounds(stageArea.reduced(6).withTrimmedTop(24));

    const int knobW = 88, knobH = 112;
    {
        auto r = humanArea.reduced(10).withTrimmedTop(30);
        auto row = r.withSizeKeepingCentre(knobW * 5, knobH);
        for (auto id : { "timing", "pitch", "vibrato", "dynamics", "variety" })
            placeKnob(id, row.removeFromLeft(knobW).reduced(2));
    }
    {
        auto r = spaceArea.reduced(12).withTrimmedTop(26);
        placeChoice("venue", r.removeFromTop(30).withWidth(240));
        r.removeFromTop(6);
        auto row = r.withSizeKeepingCentre(juce::jmin(r.getWidth(), 80 * 5), knobH - 12);
        const int w = row.getWidth() / 5;
        for (auto id : { "width", "distance", "room", "lowcut", "highcut" })
            placeKnob(id, row.removeFromLeft(w).reduced(2));
    }
    {
        auto r = mixArea.reduced(8).withTrimmedTop(26);
        placeKnob("lead", r.removeFromTop(knobH - 10).reduced(2));
        placeKnob("crowd", r.removeFromTop(knobH - 10).reduced(2));
    }
}
