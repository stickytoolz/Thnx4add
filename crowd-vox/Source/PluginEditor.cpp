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

// One colour per section: Like Me, Soprano, Alto, Tenor, Baritone, Bass, Kids.
const juce::Colour section[crowdvox::kNumSections] {
    juce::Colour(0xffe9e9f2), juce::Colour(0xffff6fae), juce::Colour(0xffff9f43),
    juce::Colour(0xffffd23f), juce::Colour(0xff3dd6c6), juce::Colour(0xff4d8dff), juce::Colour(0xffa98bff)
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
    setColour(juce::TextButton::buttonColourId, colours::panel.brighter(0.1f));
    setColour(juce::TextButton::buttonOnColourId, colours::accent);
    setColour(juce::TextButton::textColourOffId, colours::text);
    setColour(juce::TextButton::textColourOnId, colours::bg);
    setColour(juce::ProgressBar::backgroundColourId, colours::bg);
    setColour(juce::ProgressBar::foregroundColourId, colours::accent);
}

void drawPanel(juce::Graphics& g, juce::Rectangle<int> r, const juce::String& title)
{
    g.setColour(colours::panel);
    g.fillRoundedRectangle(r.toFloat(), 10.0f);
    g.setColour(colours::edge);
    g.drawRoundedRectangle(r.toFloat().reduced(0.5f), 10.0f, 1.0f);
    g.setColour(colours::accent);
    g.setFont(juce::FontOptions(13.0f, juce::Font::bold));
    g.drawText(title, r.getX() + 14, r.getY() + 8, r.getWidth() - 28, 18, juce::Justification::centredLeft);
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
// LIVE PAGE
//==============================================================================
LivePage::LivePage(CrowdVoxProcessor& p) : processor(p), stage(p)
{
    addChoice("key", "Key");
    addChoice("scale", "Scale");
    addChoice("source", "My voice");
    addChoice("register", "Octaves");
    addChoice("parts", "Harmony");
    melodyAttachment = std::make_unique<ButtonAttachment>(processor.apvts, "melody", melodyButton);
    addAndMakeVisible(melodyButton);

    for (int i = 0; i < crowdvox::kNumSections; ++i)
    {
        auto& k = addKnob(CrowdVoxProcessor::sectionParamIds[i], crowdvox::sections()[(size_t) i].name, true);
        k.slider.setColour(juce::Slider::trackColourId, colours::section[i]);
        k.label.setColour(juce::Label::textColourId, colours::section[i]);
        k.label.setFont(juce::FontOptions(12.0f));
    }
    addKnob("size", "Singers");

    addAndMakeVisible(stage);

    for (auto [id, name] : { std::pair { "timing", "Timing" }, { "pitch", "Pitch" }, { "vibrato", "Vibrato" },
                             { "dynamics", "Dynamics" }, { "variety", "Variety" }, { "breath", "Breath" } })
        addKnob(id, name);

    addChoice("venue", "Venue");
    addChoice("mic", "Mic");
    for (auto [id, name] : { std::pair { "width", "Width" }, { "distance", "Distance" }, { "room", "Room" },
                             { "lowcut", "Low Cut" }, { "highcut", "High Cut" } })
        addKnob(id, name);

    addKnob("lead", "Lead");
    addKnob("crowd", "Crowd");
}

LivePage::Knob& LivePage::addKnob(const juce::String& id, const juce::String& text, bool vertical)
{
    auto k = std::make_unique<Knob>();
    k->slider.setSliderStyle(vertical ? juce::Slider::LinearVertical : juce::Slider::RotaryHorizontalVerticalDrag);
    k->slider.setTextBoxStyle(juce::Slider::TextBoxBelow, false, 64, 18);
    k->slider.setName(id);
    k->label.setText(text, juce::dontSendNotification);
    k->label.setJustificationType(juce::Justification::centred);
    k->attachment = std::make_unique<SliderAttachment>(processor.apvts, id, k->slider);
    addAndMakeVisible(k->slider);
    addAndMakeVisible(k->label);
    knobs.push_back(std::move(k));
    return *knobs.back();
}

LivePage::Choice& LivePage::addChoice(const juce::String& id, const juce::String& text)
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

LivePage::Knob& LivePage::knob(const juce::String& id)
{
    for (auto& k : knobs) if (k->slider.getName() == id) return *k;
    jassertfalse;
    return *knobs.front();
}

LivePage::Choice& LivePage::choice(const juce::String& id)
{
    for (auto& c : choices) if (c->box.getName() == id) return *c;
    jassertfalse;
    return *choices.front();
}

void LivePage::paint(juce::Graphics& g)
{
    drawPanel(g, harmonyArea, "HARMONY");
    drawPanel(g, singersArea, "WHO'S SINGING");
    drawPanel(g, stageArea, "STAGE");
    drawPanel(g, humanArea, "HUMANIZE");
    drawPanel(g, spaceArea, "SPACE");
    drawPanel(g, mixArea, "MIX");
}

void LivePage::resized()
{
    auto placeKnob = [&](const juce::String& id, juce::Rectangle<int> r)
    {
        auto& k = knob(id);
        k.label.setBounds(r.removeFromTop(18));
        k.slider.setBounds(r);
    };
    auto placeChoice = [&](const juce::String& id, juce::Rectangle<int> r, int labelW = 70)
    {
        auto& c = choice(id);
        c.label.setBounds(r.removeFromLeft(labelW));
        c.box.setBounds(r.reduced(0, 2));
    };

    auto area = getLocalBounds();
    const int gap = 12;
    auto row1 = area.removeFromTop(300);
    area.removeFromTop(gap);
    auto row2 = area;

    harmonyArea = row1.removeFromLeft(290);  row1.removeFromLeft(gap);
    singersArea = row1.removeFromLeft(460);  row1.removeFromLeft(gap);
    stageArea = row1;

    mixArea = row2.removeFromRight(120);     row2.removeFromRight(gap);
    humanArea = row2.removeFromLeft(480);    row2.removeFromLeft(gap);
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
        auto sizeArea = r.removeFromRight(84);
        placeKnob("size", sizeArea.withSizeKeepingCentre(82, 110));
        const int w = r.getWidth() / crowdvox::kNumSections;
        for (int i = 0; i < crowdvox::kNumSections; ++i)
            placeKnob(CrowdVoxProcessor::sectionParamIds[i], r.removeFromLeft(w).reduced(1, 0));
    }

    stage.setBounds(stageArea.reduced(6).withTrimmedTop(24));

    const int knobH = 112;
    {
        auto r = humanArea.reduced(10).withTrimmedTop(30);
        const int w = r.getWidth() / 6;
        auto row = r.withSizeKeepingCentre(w * 6, knobH);
        for (auto id : { "timing", "pitch", "vibrato", "dynamics", "variety", "breath" })
            placeKnob(id, row.removeFromLeft(w).reduced(2));
    }
    {
        auto r = spaceArea.reduced(12).withTrimmedTop(26);
        auto top = r.removeFromTop(30);
        placeChoice("venue", top.removeFromLeft(top.getWidth() / 2 - 6), 50);
        top.removeFromLeft(12);
        placeChoice("mic", top, 34);
        r.removeFromTop(6);
        auto row = r.withSizeKeepingCentre(r.getWidth(), knobH - 12);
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

//==============================================================================
// STEM LIST
//==============================================================================
juce::Rectangle<int> StemList::allBounds() const
{
    return getLocalBounds().removeFromTop(40).reduced(0, 4);
}

juce::Rectangle<int> StemList::rowBounds(int i) const
{
    return getLocalBounds().withTrimmedTop(48).removeFromTop((i + 1) * 34).removeFromBottom(34).reduced(0, 2);
}

void StemList::paint(juce::Graphics& g)
{
    if (files.isEmpty())
    {
        g.setColour(colours::dim);
        g.setFont(juce::FontOptions(13.0f));
        g.drawFittedText("Your stems will show up here.\nDrag them straight onto the FL Studio Playlist.",
                         getLocalBounds().reduced(10), juce::Justification::centred, 4);
        return;
    }

    auto all = allBounds().toFloat();
    g.setColour(pressed == -1 ? colours::accent2 : colours::accent);
    g.fillRoundedRectangle(all, 8.0f);
    g.setColour(colours::bg);
    g.setFont(juce::FontOptions(14.0f, juce::Font::bold));
    g.drawText("DRAG ALL " + juce::String(files.size()) + " STEMS INTO FL", all, juce::Justification::centred);

    g.setFont(juce::FontOptions(13.0f));
    for (int i = 0; i < files.size(); ++i)
    {
        const auto r = rowBounds(i);
        if (r.getBottom() > getHeight()) break;
        g.setColour(pressed == i ? colours::edge.brighter(0.3f) : colours::edge);
        g.fillRoundedRectangle(r.toFloat(), 6.0f);
        g.setColour(colours::accent);
        g.drawText(juce::String::charToString((juce::juce_wchar) 0x2261), r.withWidth(26), juce::Justification::centred);
        g.setColour(colours::text);
        g.drawText(files[i].getFileNameWithoutExtension().fromLastOccurrenceOf(" - ", false, false),
                   r.withTrimmedLeft(28).withTrimmedRight(8), juce::Justification::centredLeft);
    }
}

void StemList::mouseDown(const juce::MouseEvent& e)
{
    dragStarted = false;
    pressed = -2;
    if (files.isEmpty()) return;
    if (allBounds().contains(e.getPosition())) pressed = -1;
    for (int i = 0; i < files.size(); ++i)
        if (rowBounds(i).contains(e.getPosition())) pressed = i;
    repaint();
}

void StemList::mouseDrag(const juce::MouseEvent& e)
{
    if (dragStarted || pressed == -2 || e.getDistanceFromDragStart() < 6) return;
    dragStarted = true;
    juce::StringArray paths;
    if (pressed == -1)
        for (auto& f : files) paths.add(f.getFullPathName());
    else
        paths.add(files[pressed].getFullPathName());
    juce::DragAndDropContainer::performExternalDragDropOfFiles(paths, false, this);
}

//==============================================================================
// STEMS PAGE
//==============================================================================
StemsPage::StemsPage(CrowdVoxProcessor& p) : processor(p)
{
    auto& opts = processor.stemOptions;

    addAndMakeVisible(browseButton);
    browseButton.onClick = [this]
    {
        chooser = std::make_unique<juce::FileChooser>("Choose a vocal", juce::File(), "*.wav;*.aif;*.aiff;*.flac;*.ogg;*.mp3");
        chooser->launchAsync(juce::FileBrowserComponent::openMode | juce::FileBrowserComponent::canSelectFiles,
                             [this](const juce::FileChooser& fc)
                             {
                                 if (fc.getResult().existsAsFile()) loadFile(fc.getResult());
                             });
    };

    addAndMakeVisible(captureButton);
    captureButton.setClickingTogglesState(false);
    captureButton.onClick = [this]
    {
        if (processor.isCapturing()) processor.stopCapture();
        else processor.startCapture();
        timerCallback();
    };

    sourceLabel.setColour(juce::Label::textColourId, colours::text);
    sourceLabel.setFont(juce::FontOptions(14.0f, juce::Font::bold));
    addAndMakeVisible(sourceLabel);
    captureHint.setText("Capture: press it, play your vocal in FL, press it again.", juce::dontSendNotification);
    captureHint.setFont(juce::FontOptions(12.0f));
    addAndMakeVisible(captureHint);

    // Choir
    for (int i = 0; i < crowdvox::numChoirModels; ++i) modelBox.addItem(crowdvox::choirModels[i].name, i + 1);
    for (int i = 0; i < (int) crowdvox::mics().size(); ++i) micBox.addItem(crowdvox::mics()[(size_t) i].name, i + 1);
    modelBox.getSelectedIdAsValue().referTo(opts.getPropertyAsValue("model", nullptr));
    micBox.getSelectedIdAsValue().referTo(opts.getPropertyAsValue("mic", nullptr));

    keyBox.addItemList(crowdvox::keyNames(), 1);
    for (int i = 0; i < (int) crowdvox::scales().size(); ++i) scaleBox.addItem(crowdvox::scales()[(size_t) i].name, i + 1);
    voiceBox.addItemList(crowdvox::sourceNames(), 1);
    keyAtt = std::make_unique<juce::AudioProcessorValueTreeState::ComboBoxAttachment>(processor.apvts, "key", keyBox);
    scaleAtt = std::make_unique<juce::AudioProcessorValueTreeState::ComboBoxAttachment>(processor.apvts, "scale", scaleBox);
    voiceAtt = std::make_unique<juce::AudioProcessorValueTreeState::ComboBoxAttachment>(processor.apvts, "source", voiceBox);

    for (auto* b : { &modelBox, &micBox, &keyBox, &scaleBox, &voiceBox }) addAndMakeVisible(b);
    addLabel(modelLabel, "Choir model");
    addLabel(micLabel, "Microphone");
    addLabel(keyLabel, "Key");
    addLabel(scaleLabel, "Scale");
    addLabel(voiceLabel, "My voice");
    addLabel(singersLabel, "Singers per layer");

    singersSlider.setSliderStyle(juce::Slider::LinearHorizontal);
    singersSlider.setRange(4, crowdvox::kMaxVoices, 1);
    singersSlider.setTextBoxStyle(juce::Slider::TextBoxRight, false, 40, 20);
    singersSlider.setColour(juce::Slider::trackColourId, colours::accent);
    singersSlider.setColour(juce::Slider::thumbColourId, colours::text);
    singersSlider.getValueObject().referTo(opts.getPropertyAsValue("singers", nullptr));
    addAndMakeVisible(singersSlider);

    roomToggle.getToggleStateValue().referTo(opts.getPropertyAsValue("room", nullptr));
    stereoToggle.getToggleStateValue().referTo(opts.getPropertyAsValue("stereo", nullptr));
    addAndMakeVisible(roomToggle);
    addAndMakeVisible(stereoToggle);

    // Layers
    for (const auto& layer : crowdvox::stemLayers)
    {
        auto* t = layerToggles.add(new juce::ToggleButton(layer.name));
        t->getToggleStateValue().referTo(opts.getPropertyAsValue(layer.id, nullptr));
        addAndMakeVisible(t);
    }

    // Create
    createButton.setColour(juce::TextButton::buttonColourId, colours::accent);
    createButton.setColour(juce::TextButton::textColourOffId, colours::bg);
    createButton.onClick = [this]
    {
        juce::String error;
        if (! processor.createStems(error))
            statusLabel.setText(error, juce::dontSendNotification);
        timerCallback();
    };
    addAndMakeVisible(createButton);
    cancelButton.onClick = [this] { processor.getRenderer().cancel(); };
    addAndMakeVisible(cancelButton);
    addAndMakeVisible(progressBar);
    statusLabel.setColour(juce::Label::textColourId, colours::text);
    statusLabel.setJustificationType(juce::Justification::centred);
    addAndMakeVisible(statusLabel);

    addAndMakeVisible(stemList);
    openFolderButton.onClick = [this]
    {
        const auto folder = processor.getStemsFolder();
        if (folder.isDirectory()) folder.revealToUser();
    };
    addAndMakeVisible(openFolderButton);

    startTimerHz(10);
    timerCallback();
}

void StemsPage::addLabel(juce::Label& l, const juce::String& text)
{
    l.setText(text, juce::dontSendNotification);
    addAndMakeVisible(l);
}

void StemsPage::loadFile(const juce::File& f)
{
    juce::String error;
    if (! processor.loadSourceFile(f, error))
        statusLabel.setText(error, juce::dontSendNotification);
    else
        statusLabel.setText("Vocal loaded. Choose a choir and press CREATE VOCALS.", juce::dontSendNotification);
    timerCallback();
}

void StemsPage::filesDropped(const juce::StringArray& files, int, int)
{
    dragOver = false;
    repaint();
    if (! files.isEmpty()) loadFile(juce::File(files[0]));
}

void StemsPage::timerCallback()
{
    const bool capturing = processor.isCapturing();
    if (capturing)
    {
        const int secs = (int) processor.getCapturedSeconds();
        captureButton.setButtonText(juce::String::charToString((juce::juce_wchar) 0x25A0) + " Stop capture  "
                                    + juce::String(secs / 60) + ":" + juce::String(secs % 60).paddedLeft('0', 2));
        captureButton.setColour(juce::TextButton::buttonColourId, colours::accent2);
        sourceLabel.setText("Recording from the track... play your vocal", juce::dontSendNotification);
    }
    else
    {
        captureButton.setButtonText(juce::String::charToString((juce::juce_wchar) 0x25CF) + " Capture from track");
        captureButton.setColour(juce::TextButton::buttonColourId, colours::panel.brighter(0.1f));
        sourceLabel.setText(processor.getSourceDescription(), juce::dontSendNotification);
    }

    auto& r = processor.getRenderer();
    const bool busy = r.isBusy();
    progressValue = busy || r.getProgress() > 0.0f ? (double) r.getProgress() : 0.0;
    createButton.setEnabled(! busy && ! capturing);
    cancelButton.setVisible(busy);
    if (busy || r.getStatus().isNotEmpty())
        if (busy || ! r.getResults().isEmpty() || r.getStatus() == "Stopped.")
            statusLabel.setText(r.getStatus(), juce::dontSendNotification);
    stemList.setFiles(r.getResults());
    openFolderButton.setEnabled(processor.getStemsFolder().isDirectory());
}

void StemsPage::paint(juce::Graphics& g)
{
    drawPanel(g, vocalArea, "1. YOUR VOCAL");
    drawPanel(g, choirArea, "2. YOUR CHOIR");
    drawPanel(g, layersArea, "3. LAYERS");
    drawPanel(g, stemsArea, "4. YOUR STEMS");

    auto dz = dropZone.toFloat();
    g.setColour(dragOver ? colours::accent.withAlpha(0.15f) : colours::bg);
    g.fillRoundedRectangle(dz, 8.0f);
    juce::Path border;
    border.addRoundedRectangle(dz.reduced(1.0f), 8.0f);
    juce::Path dashed;
    const float dashes[] = { 6.0f, 4.0f };
    juce::PathStrokeType(1.5f).createDashedStroke(dashed, border, dashes, 2);
    g.setColour(dragOver ? colours::accent : colours::dim);
    g.fillPath(dashed);
    g.setFont(juce::FontOptions(14.0f));
    g.drawFittedText("Drop a dry vocal here\n(WAV, AIFF, FLAC, OGG, MP3)", dropZone.reduced(8).withTrimmedBottom(36),
                     juce::Justification::centred, 2);
}

void StemsPage::resized()
{
    auto area = getLocalBounds();
    const int gap = 12;
    auto left = area.removeFromLeft(330);  area.removeFromLeft(gap);
    auto mid = area.removeFromLeft(380);   area.removeFromLeft(gap);
    stemsArea = area;

    vocalArea = left.removeFromTop(290);   left.removeFromTop(gap);
    layersArea = left;
    choirArea = mid;

    {
        auto r = vocalArea.reduced(14).withTrimmedTop(26);
        dropZone = r.removeFromTop(120);
        browseButton.setBounds(dropZone.withSizeKeepingCentre(110, 28).withY(dropZone.getBottom() - 38));
        r.removeFromTop(10);
        sourceLabel.setBounds(r.removeFromTop(24));
        r.removeFromTop(8);
        captureButton.setBounds(r.removeFromTop(32));
        r.removeFromTop(4);
        captureHint.setBounds(r.removeFromTop(36));
    }
    {
        auto r = layersArea.reduced(14).withTrimmedTop(28);
        const int h = 30;
        layerToggles[0]->setBounds(r.removeFromTop(h));   // Main Choir on its own row, then pairs
        for (int i = 1; i < layerToggles.size(); i += 2)
        {
            auto line = r.removeFromTop(h);
            layerToggles[i]->setBounds(line.removeFromLeft(line.getWidth() / 2));
            if (i + 1 < layerToggles.size()) layerToggles[i + 1]->setBounds(line);
        }
    }
    {
        auto r = choirArea.reduced(14).withTrimmedTop(28);
        auto row = [&r](juce::Label& l, juce::Component& c)
        {
            auto line = r.removeFromTop(30);
            l.setBounds(line.removeFromLeft(120));
            c.setBounds(line.reduced(0, 2));
            r.removeFromTop(8);
        };
        row(modelLabel, modelBox);
        row(micLabel, micBox);
        row(keyLabel, keyBox);
        row(scaleLabel, scaleBox);
        row(voiceLabel, voiceBox);
        row(singersLabel, singersSlider);
        auto toggles = r.removeFromTop(26);
        roomToggle.setBounds(toggles.removeFromLeft(toggles.getWidth() / 2 + 20));
        stereoToggle.setBounds(toggles);
        r.removeFromTop(14);
        createButton.setBounds(r.removeFromTop(46));
        r.removeFromTop(10);
        auto prog = r.removeFromTop(22);
        cancelButton.setBounds(prog.removeFromRight(60));
        prog.removeFromRight(6);
        progressBar.setBounds(prog);
        r.removeFromTop(6);
        statusLabel.setBounds(r.removeFromTop(40));
    }
    {
        auto r = stemsArea.reduced(14).withTrimmedTop(28);
        openFolderButton.setBounds(r.removeFromBottom(30));
        r.removeFromBottom(8);
        stemList.setBounds(r);
    }
}

//==============================================================================
// EDITOR
//==============================================================================
CrowdVoxEditor::CrowdVoxEditor(CrowdVoxProcessor& p)
    : AudioProcessorEditor(&p), processor(p), livePage(p), stemsPage(p)
{
    setLookAndFeel(&look);

    for (auto* t : { &liveTab, &stemsTab })
    {
        t->setClickingTogglesState(true);
        t->setRadioGroupId(1);
        addAndMakeVisible(t);
    }
    liveTab.onClick = [this] { showPage(0); };
    stemsTab.onClick = [this] { showPage(1); };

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

    addChildComponent(livePage);
    addChildComponent(stemsPage);
    showPage(0);

    setSize(1100, 650);
    startTimerHz(15);
}

CrowdVoxEditor::~CrowdVoxEditor()
{
    setLookAndFeel(nullptr);
}

void CrowdVoxEditor::showPage(int page)
{
    liveTab.setToggleState(page == 0, juce::dontSendNotification);
    stemsTab.setToggleState(page == 1, juce::dontSendNotification);
    livePage.setVisible(page == 0);
    stemsPage.setVisible(page == 1);
    presetBox.setVisible(page == 0);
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
    g.drawText("CROWD VOX", 20, 12, 200, 36, juce::Justification::centredLeft);
}

void CrowdVoxEditor::resized()
{
    auto area = getLocalBounds().reduced(16);
    auto header = area.removeFromTop(44);
    header.removeFromLeft(200);
    liveTab.setBounds(header.removeFromLeft(130).reduced(0, 6));
    header.removeFromLeft(6);
    stemsTab.setBounds(header.removeFromLeft(140).reduced(0, 6));
    hearing.setBounds(header.removeFromRight(180));
    header.removeFromRight(10);
    presetBox.setBounds(header.removeFromRight(240).reduced(0, 8));
    area.removeFromTop(10);
    livePage.setBounds(area);
    stemsPage.setBounds(area);
}
