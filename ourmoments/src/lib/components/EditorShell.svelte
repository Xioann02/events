<script>
  import { tick } from 'svelte'
  import { getOccasion, getTemplate, selectableOccasions, templates } from '../catalog.js'
  import ExactTemplateFrame from './ExactTemplateFrame.svelte'
  import LogoMark from './LogoMark.svelte'
  import PreviewFrame from './PreviewFrame.svelte'

  let {
    draft = $bindable(),
    cartCount = 0,
    onBack,
    onOccasionChange,
    onTemplateChange,
    onAddToCart,
    onOpenCart,
    primaryActionLabel = '',
    showCart = true,
  } = $props()

  let previewMode = $state('desktop')
  let mobilePane = $state('edit')
  let templatePickerOpen = $state(false)
  let templateSearch = $state('')
  let templatePage = $state(0)
  let templateSearchInput = $state()
  let statusMessage = $state('Your live preview is ready.')
  let statusTimer
  const templatePageSize = 6

  let occasion = $derived(getOccasion(draft.occasionId))
  let template = $derived(getTemplate(draft.templateId))
  let primaryLabel = $derived(primaryActionLabel || 'Choose a plan')
  let filteredTemplates = $derived(
    templates.filter((item) => `${item.name} ${item.personality}`.toLowerCase().includes(templateSearch.trim().toLowerCase())),
  )
  let templatePageCount = $derived(Math.max(1, Math.ceil(filteredTemplates.length / templatePageSize)))
  let visibleTemplates = $derived(filteredTemplates.slice(templatePage * templatePageSize, (templatePage + 1) * templatePageSize))

  function announce(message) {
    statusMessage = message
    window.clearTimeout(statusTimer)
    statusTimer = window.setTimeout(() => {
      statusMessage = 'Changes appear in the preview as you type.'
    }, 2600)
  }

  async function hideSection(sectionId) {
    draft.sections[sectionId] = false
    document.querySelector(`[data-editor-section="${sectionId}"]`)?.removeAttribute('open')
    announce(`${occasion.sectionLabels[sectionId]} section hidden. Use the eye button to show it again.`)
    await tick()
    document.querySelector(`[data-show-section="${sectionId}"]`)?.focus()
  }

  async function showSection(event, sectionId) {
    event.preventDefault()
    event.stopPropagation()
    draft.sections[sectionId] = true
    announce(`${occasion.sectionLabels[sectionId]} section is visible again.`)
    await tick()
    const section = document.querySelector(`[data-editor-section="${sectionId}"]`)
    if (section) section.open = true
  }

  function preventHiddenSectionToggle(event, sectionId) {
    if (!draft.sections[sectionId]) event.preventDefault()
  }

  function chooseTemplate(templateId) {
    draft.templateId = templateId
    onTemplateChange(templateId)
    templatePickerOpen = false
    announce(`${getTemplate(templateId).name} template selected.`)
  }

  async function openTemplatePicker() {
    templateSearch = ''
    templatePage = Math.floor(Math.max(0, templates.findIndex((item) => item.id === draft.templateId)) / templatePageSize)
    templatePickerOpen = true
    await tick()
    templateSearchInput?.focus()
  }

  function searchTemplates(event) {
    templateSearch = event.currentTarget.value
    templatePage = 0
  }

  async function optimizePhoto(file) {
    if (!file.type.startsWith('image/') || file.size > 12 * 1024 * 1024) {
      throw new Error('Choose an image smaller than 12 MB.')
    }

    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()

    let dataUrl = canvas.toDataURL('image/webp', 0.78)
    if (dataUrl.length > 900_000) dataUrl = canvas.toDataURL('image/webp', 0.56)
    if (dataUrl.length > 900_000) throw new Error('This image is too large after compression. Choose a smaller image.')
    return dataUrl
  }

  async function uploadPhoto(slot, event) {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return

    try {
      const dataUrl = await optimizePhoto(file)
      draft.images.cover = dataUrl
      draft.images.coverPosition = { x: 50, y: 50 }
      draft.images.coverZoom = 1
      announce('Photo updated in your invitation preview.')
    } catch (error) {
      announce(error instanceof Error ? error.message : 'That photo could not be uploaded.')
    } finally {
      input.value = ''
    }
  }

  function removePhoto() {
    draft.images.cover = ''
    draft.images.coverPosition = { x: 50, y: 50 }
    draft.images.coverZoom = 1
    announce('The template photo has been restored.')
  }

  function centerCoverPhoto() {
    draft.images.coverPosition = { x: 50, y: 50 }
    announce('Cover photo centered.')
  }

  function setCoverPosition(axis, event) {
    draft.images.coverPosition[axis] = Number(event.currentTarget.value)
  }

  function setCoverZoom(event) {
    draft.images.coverZoom = Number(event.currentTarget.value)
  }

  function saveCoverPosition(position) {
    draft.images.coverPosition = position
  }

  function addScheduleItem() {
    draft.scheduleItems.push({ time: '7:00 PM', title: 'New moment', detail: 'Add a detail' })
    announce('Schedule item added.')
  }

  function removeScheduleItem(index) {
    draft.scheduleItems.splice(index, 1)
    announce('Schedule item removed.')
  }

  function addFaqItem() {
    draft.faqItems.push({ question: 'A new question', answer: 'Add your answer here.' })
    announce('Question added.')
  }

  function removeFaqItem(index) {
    draft.faqItems.splice(index, 1)
    announce('Question removed.')
  }
</script>

<p class="sr-only" aria-live="polite">{statusMessage}</p>

<div class="editor-page">
  <header class="editor-topbar">
    <div class="editor-topbar__left">
      <button class="back-button" type="button" onclick={onBack} aria-label="Back to templates">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
      </button>
      <button class="editor-brand" type="button" onclick={onBack} aria-label="Back to ourmoments.io home">
        <LogoMark />
        <span>ourmoments<span>.io</span></span>
      </button>
      <div class="editor-title">
        <span>{template.name}</span>
        <p><i></i> Live preview</p>
      </div>
    </div>

    <div class="editor-topbar__center">
      <div class="device-toggle" aria-label="Preview size">
        <button class:active={previewMode === 'desktop'} type="button" onclick={() => (previewMode = 'desktop')} aria-label="Desktop preview">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="13" rx="2" /><path d="M9 21h6m-3-4v4" /></svg>
        </button>
        <button class:active={previewMode === 'mobile'} type="button" onclick={() => (previewMode = 'mobile')} aria-label="Mobile preview">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="2" width="10" height="20" rx="2" /><path d="M10 5h4m-2 13.5v.5" /></svg>
        </button>
      </div>
    </div>

    <div class="editor-topbar__actions">
      {#if showCart}
        <button class="editor-cart" type="button" onclick={onOpenCart} aria-label={`Open cart, ${cartCount} items`}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 8.5h11l-.6 11h-9.8l-.6-11Z" /><path d="M9 9V7a3 3 0 0 1 6 0v2" /></svg>
          <span>{cartCount}</span>
        </button>
      {/if}
      <button class="button button--dark add-cart-top" type="button" onclick={onAddToCart}>
        {primaryLabel}
        <span aria-hidden="true">→</span>
      </button>
    </div>
  </header>

  <div class="mobile-pane-switch" role="tablist" aria-label="Editor view">
    <button class:active={mobilePane === 'edit'} role="tab" aria-selected={mobilePane === 'edit'} type="button" onclick={() => (mobilePane = 'edit')}>
      Edit details
    </button>
    <button class:active={mobilePane === 'preview'} role="tab" aria-selected={mobilePane === 'preview'} type="button" onclick={() => (mobilePane = 'preview')}>
      See preview
    </button>
  </div>

  <main class="editor-workspace">
    <aside class:mobile-hidden={mobilePane !== 'edit'} class="editor-panel" aria-label="Invitation editor">
      <div class="editor-panel__intro">
        <span class="editor-step">Your invitation</span>
        <h1>Make it yours.</h1>
        <p>We have kept this simple: add the details that matter and remove anything you do not need.</p>
      </div>

      <div class="editor-groups">
        <details class="editor-group" open>
          <summary>
            <span class="summary-icon" aria-hidden="true">01</span>
            <span><strong>The essentials</strong><small>Occasion, names & invitation copy</small></span>
            <i aria-hidden="true">+</i>
          </summary>
          <div class="editor-group__body">
            <label class="field">
              <span>Occasion</span>
              <select class="occasion-select" value={draft.occasionId} onchange={(event) => onOccasionChange(event.currentTarget.value)}>
                {#if occasion.hiddenFromPicker}
                  <option value={occasion.id} hidden disabled>{occasion.label}</option>
                {/if}
                {#each selectableOccasions as item}<option value={item.id}>{item.label}</option>{/each}
              </select>
            </label>

            <fieldset class="template-picker">
              <legend>Template</legend>
              <button
                class="template-picker__current"
                type="button"
                onclick={openTemplatePicker}
                aria-haspopup="true"
                aria-expanded={templatePickerOpen}
              >
                <span class="template-picker__current-preview" aria-hidden="true">
                  <ExactTemplateFrame draft={{ ...draft }} showChrome={false} thumbnail={true} title={`${template.name} template preview`} />
                </span>
                <span class="template-picker__current-meta">
                  <small>Selected template</small>
                  <strong>{template.name}</strong>
                  <span>{template.personality}</span>
                </span>
                <span class="template-picker__change">Change <i aria-hidden="true">⌄</i></span>
              </button>

              {#if templatePickerOpen}
                <div class="template-picker__panel">
                  <div class="template-picker__toolbar">
                    <label>
                      <span class="sr-only">Search templates</span>
                      <input
                        bind:this={templateSearchInput}
                        type="search"
                        value={templateSearch}
                        oninput={searchTemplates}
                        placeholder="Search templates"
                      />
                    </label>
                    <button type="button" onclick={() => (templatePickerOpen = false)} aria-label="Close template picker">×</button>
                  </div>

                  <div class="template-picker__results">
                    <span>{filteredTemplates.length} {filteredTemplates.length === 1 ? 'template' : 'templates'}</span>
                    {#if templatePageCount > 1}<span>Page {templatePage + 1} of {templatePageCount}</span>{/if}
                  </div>

                  {#if visibleTemplates.length > 0}
                    <div class="template-picker__list" role="radiogroup" aria-label="Choose a template">
                      {#each visibleTemplates as item (item.id)}
                        <button
                          class="template-option"
                          class:active={draft.templateId === item.id}
                          type="button"
                          onclick={() => chooseTemplate(item.id)}
                          role="radio"
                          aria-checked={draft.templateId === item.id}
                        >
                          <span class="template-option__preview" aria-hidden="true">
                            <ExactTemplateFrame
                              draft={{ ...draft, templateId: item.id }}
                              showChrome={false}
                              thumbnail={true}
                              title={`${item.name} template preview`}
                            />
                          </span>
                          <span class="template-option__meta">
                            <strong>{item.name}</strong>
                            <small>{item.personality}</small>
                          </span>
                          <span class="template-option__check" aria-hidden="true">✓</span>
                        </button>
                      {/each}
                    </div>
                  {:else}
                    <p class="template-picker__empty">No templates match “{templateSearch}”.</p>
                  {/if}

                  {#if templatePageCount > 1}
                    <div class="template-picker__pagination">
                      <button type="button" disabled={templatePage === 0} onclick={() => (templatePage -= 1)}>← Previous</button>
                      <button type="button" disabled={templatePage >= templatePageCount - 1} onclick={() => (templatePage += 1)}>Next →</button>
                    </div>
                  {/if}
                </div>
              {/if}
            </fieldset>

            <label class="field">
              <span>{occasion.titleLabel}</span>
              <input bind:value={draft.title} placeholder={occasion.titlePlaceholder} maxlength="70" />
              <small>{draft.title.length}/70</small>
            </label>
            <label class="field">
              <span>Small introduction</span>
              <input bind:value={draft.eyebrow} maxlength="80" />
            </label>

            <section class="photo-customization" aria-labelledby="photo-customization-heading">
              <div class="photo-customization__intro">
                <strong id="photo-customization-heading">Template photos</strong>
                <span>Replace the cover photo; gallery samples match your occasion.</span>
              </div>
              <label class="field image-upload-field">
                <span>Cover photo</span>
                <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onchange={(event) => uploadPhoto('cover', event)} />
                {#if draft.images.cover}
                  <span class="photo-position-hint">Drag the photo in the preview to adjust its crop.</span>
                  <div class="photo-upload-actions">
                    <button type="button" class="photo-reset" onclick={centerCoverPhoto}>Center photo</button>
                    <button type="button" class="photo-reset" onclick={removePhoto}>Restore template photo</button>
                  </div>
                  <label class="field photo-position-control">
                    <span>Horizontal position</span>
                    <input type="range" min="0" max="100" value={draft.images.coverPosition.x} oninput={(event) => setCoverPosition('x', event)} />
                  </label>
                  <label class="field photo-position-control">
                    <span>Vertical position</span>
                    <input type="range" min="0" max="100" value={draft.images.coverPosition.y} oninput={(event) => setCoverPosition('y', event)} />
                  </label>
                  <label class="field photo-position-control">
                    <span>Photo zoom</span>
                    <input type="range" min="0.5" max="2" step="0.01" value={draft.images.coverZoom} oninput={setCoverZoom} />
                  </label>
                {/if}
              </label>
              <p class="editor-note"><span>i</span> Gallery photos are examples. Guests can add real photos after publishing is available.</p>
            </section>
          </div>
        </details>

        <details class="editor-group" open>
          <summary>
            <span class="summary-icon" aria-hidden="true">02</span>
            <span><strong>Date & place</strong><small>When and where it is happening</small></span>
            <i aria-hidden="true">+</i>
          </summary>
          <div class="editor-group__body">
            <div class="field-row field-row--two">
              <label><span>Date</span><input type="date" bind:value={draft.date} /></label>
              <label><span>Start time</span><input type="time" bind:value={draft.time} /></label>
            </div>
            <label class="field"><span>Venue</span><input bind:value={draft.venue} maxlength="80" /></label>
            <label class="field"><span>City or location</span><input bind:value={draft.location} maxlength="80" /></label>
          </div>
        </details>

          <details class:hidden-section={!draft.sections.story} class="editor-group" data-editor-section="story" aria-disabled={!draft.sections.story}>
            <summary onclick={(event) => preventHiddenSectionToggle(event, 'story')}>
              <span class="summary-icon" aria-hidden="true">03</span>
              <span><strong>{occasion.sectionLabels.story}</strong><small>{draft.sections.story ? 'A short personal introduction' : 'Hidden from your invitation'}</small></span>
              {#if draft.sections.story}
                <i aria-hidden="true">+</i>
              {:else}
                <button class="show-section" type="button" data-show-section="story" onclick={(event) => showSection(event, 'story')} aria-label={`Show ${occasion.sectionLabels.story} section`}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" /><circle cx="12" cy="12" r="2.5" /></svg>
                  <span>Show section</span>
                </button>
              {/if}
            </summary>
            <div class="editor-group__body" inert={!draft.sections.story}>
              <div class="section-action-row">
                <span>Visible on your invitation</span>
                <button class="hide-section" type="button" onclick={() => hideSection('story')}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 4.2A10.5 10.5 0 0 1 12 4c6 0 9.5 8 9.5 8a17 17 0 0 1-2.1 3.2M6.2 6.2C3.8 8.1 2.5 12 2.5 12S6 20 12 20a9.8 9.8 0 0 0 4.1-.9" /></svg>
                  Hide section
                </button>
              </div>
              <label class="field"><span>Heading</span><input bind:value={draft.storyTitle} maxlength="90" /></label>
              <label class="field"><span>Your message</span><textarea bind:value={draft.storyBody} rows="5" maxlength="480"></textarea></label>
              {#if draft.occasionId === 'wedding'}
                <div class="field-row field-row--two">
                  <label><span>First family label</span><input bind:value={draft.hostOneLabel} maxlength="50" /></label>
                  <label><span>First family name</span><input bind:value={draft.hostOne} maxlength="70" /></label>
                </div>
                <div class="field-row field-row--two">
                  <label><span>Second family label</span><input bind:value={draft.hostTwoLabel} maxlength="50" /></label>
                  <label><span>Second family name</span><input bind:value={draft.hostTwo} maxlength="70" /></label>
                </div>
              {/if}
            </div>
          </details>

          <details class:hidden-section={!draft.sections.schedule} class="editor-group" data-editor-section="schedule" aria-disabled={!draft.sections.schedule}>
            <summary onclick={(event) => preventHiddenSectionToggle(event, 'schedule')}>
              <span class="summary-icon" aria-hidden="true">04</span>
              <span><strong>{occasion.sectionLabels.schedule}</strong><small>{draft.sections.schedule ? 'The flow of your celebration' : 'Hidden from your invitation'}</small></span>
              {#if draft.sections.schedule}
                <i aria-hidden="true">+</i>
              {:else}
                <button class="show-section" type="button" data-show-section="schedule" onclick={(event) => showSection(event, 'schedule')} aria-label={`Show ${occasion.sectionLabels.schedule} section`}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" /><circle cx="12" cy="12" r="2.5" /></svg>
                  <span>Show section</span>
                </button>
              {/if}
            </summary>
            <div class="editor-group__body" inert={!draft.sections.schedule}>
              <div class="section-action-row">
                <span>{draft.scheduleItems.length} moments</span>
                <button class="hide-section" type="button" onclick={() => hideSection('schedule')}>Hide section</button>
              </div>
              <label class="field"><span>Heading</span><input bind:value={draft.scheduleTitle} maxlength="100" /></label>
              <div class="repeat-list">
                {#each draft.scheduleItems as item, index}
                  <fieldset class="repeat-card">
                    <legend>Moment {index + 1}</legend>
                    {#if draft.scheduleItems.length > 1}
                      <button class="repeat-remove" type="button" onclick={() => removeScheduleItem(index)} aria-label={`Remove schedule item ${index + 1}`}>×</button>
                    {/if}
                    <label><span>Time</span><input bind:value={item.time} maxlength="20" /></label>
                    <label><span>What happens</span><input bind:value={item.title} maxlength="60" /></label>
                    <label><span>Little detail</span><input bind:value={item.detail} maxlength="60" /></label>
                  </fieldset>
                {/each}
              </div>
              {#if draft.scheduleItems.length < 5}
                <button class="add-row-button" type="button" onclick={addScheduleItem}><span>+</span> Add another moment</button>
              {/if}
            </div>
          </details>

          <details class:hidden-section={!draft.sections.rsvp} class="editor-group" data-editor-section="rsvp" aria-disabled={!draft.sections.rsvp}>
            <summary onclick={(event) => preventHiddenSectionToggle(event, 'rsvp')}>
              <span class="summary-icon" aria-hidden="true">05</span>
              <span><strong>{occasion.sectionLabels.rsvp}</strong><small>{draft.sections.rsvp ? 'Help guests reply' : 'Hidden from your invitation'}</small></span>
              {#if draft.sections.rsvp}
                <i aria-hidden="true">+</i>
              {:else}
                <button class="show-section" type="button" data-show-section="rsvp" onclick={(event) => showSection(event, 'rsvp')} aria-label={`Show ${occasion.sectionLabels.rsvp} section`}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" /><circle cx="12" cy="12" r="2.5" /></svg>
                  <span>Show section</span>
                </button>
              {/if}
            </summary>
            <div class="editor-group__body" inert={!draft.sections.rsvp}>
              <div class="section-action-row"><span>Response form included</span><button class="hide-section" type="button" onclick={() => hideSection('rsvp')}>Hide section</button></div>
              <label class="field"><span>Heading</span><input bind:value={draft.rsvpTitle} maxlength="80" /></label>
              <label class="field"><span>Deadline or note</span><textarea bind:value={draft.rsvpBody} rows="3" maxlength="180"></textarea></label>
              <p class="editor-note"><span>i</span> Guest response collection will be connected when publishing is available.</p>
            </div>
          </details>

          <details class:hidden-section={!draft.sections.faq} class="editor-group" data-editor-section="faq" aria-disabled={!draft.sections.faq}>
            <summary onclick={(event) => preventHiddenSectionToggle(event, 'faq')}>
              <span class="summary-icon" aria-hidden="true">06</span>
              <span><strong>{occasion.sectionLabels.faq}</strong><small>{draft.sections.faq ? 'Answer common guest questions' : 'Hidden from your invitation'}</small></span>
              {#if draft.sections.faq}
                <i aria-hidden="true">+</i>
              {:else}
                <button class="show-section" type="button" data-show-section="faq" onclick={(event) => showSection(event, 'faq')} aria-label={`Show ${occasion.sectionLabels.faq} section`}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" /><circle cx="12" cy="12" r="2.5" /></svg>
                  <span>Show section</span>
                </button>
              {/if}
            </summary>
            <div class="editor-group__body" inert={!draft.sections.faq}>
              <div class="section-action-row"><span>{draft.faqItems.length} questions</span><button class="hide-section" type="button" onclick={() => hideSection('faq')}>Hide section</button></div>
              <label class="field"><span>Heading</span><input bind:value={draft.faqTitle} maxlength="80" /></label>
              <div class="repeat-list">
                {#each draft.faqItems as item, index}
                  <fieldset class="repeat-card">
                    <legend>Question {index + 1}</legend>
                    {#if draft.faqItems.length > 1}<button class="repeat-remove" type="button" onclick={() => removeFaqItem(index)} aria-label={`Remove question ${index + 1}`}>×</button>{/if}
                    <label><span>Question</span><input bind:value={item.question} maxlength="90" /></label>
                    <label><span>Answer</span><textarea bind:value={item.answer} rows="3" maxlength="250"></textarea></label>
                  </fieldset>
                {/each}
              </div>
              {#if draft.faqItems.length < 5}<button class="add-row-button" type="button" onclick={addFaqItem}><span>+</span> Add a question</button>{/if}
            </div>
          </details>

          <details class:hidden-section={!draft.sections.gallery} class="editor-group" data-editor-section="gallery" aria-disabled={!draft.sections.gallery}>
            <summary onclick={(event) => preventHiddenSectionToggle(event, 'gallery')}>
              <span class="summary-icon" aria-hidden="true">07</span>
              <span><strong>{occasion.sectionLabels.gallery}</strong><small>{draft.sections.gallery ? 'A visual moment on the page' : 'Hidden from your invitation'}</small></span>
              {#if draft.sections.gallery}
                <i aria-hidden="true">+</i>
              {:else}
                <button class="show-section" type="button" data-show-section="gallery" onclick={(event) => showSection(event, 'gallery')} aria-label={`Show ${occasion.sectionLabels.gallery} section`}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" /><circle cx="12" cy="12" r="2.5" /></svg>
                  <span>Show section</span>
                </button>
              {/if}
            </summary>
            <div class="editor-group__body" inert={!draft.sections.gallery}>
              <div class="section-action-row"><span>Sample images for now</span><button class="hide-section" type="button" onclick={() => hideSection('gallery')}>Hide section</button></div>
              <label class="field"><span>Heading</span><input bind:value={draft.galleryTitle} maxlength="80" /></label>
              <label class="field"><span>Short introduction</span><textarea bind:value={draft.galleryBody} rows="3" maxlength="200"></textarea></label>
              <p class="editor-note"><span>i</span> Personal photo uploads will be part of the publishing step.</p>
            </div>
          </details>

        <details class="editor-group">
          <summary>
            <span class="summary-icon" aria-hidden="true">08</span>
            <span><strong>Closing note</strong><small>The final line on your page</small></span>
            <i aria-hidden="true">+</i>
          </summary>
          <div class="editor-group__body">
            <label class="field"><span>Footer note</span><input bind:value={draft.footerNote} maxlength="120" /></label>
          </div>
        </details>
      </div>

      <div class="editor-panel__end">
        <span>That is everything.</span>
        <p>Choose a plan when your invitation is ready.</p>
      </div>
    </aside>

    <section class:mobile-hidden={mobilePane !== 'preview'} class="preview-workspace" aria-label="Live invitation preview">
      <div class="preview-workspace__header">
        <div>
          <span>Live result</span>
          <p>{template.name} · {occasion.label}</p>
        </div>
        <p class="preview-help"><span aria-hidden="true">↯</span> Changes appear here instantly</p>
      </div>
      <div class="preview-stage">
        <PreviewFrame {draft} mode={previewMode} onCoverPositionChange={saveCoverPosition} />
      </div>
    </section>
  </main>

  <div class="mobile-editor-bar">
    <button type="button" onclick={() => (mobilePane = mobilePane === 'edit' ? 'preview' : 'edit')}>
      {mobilePane === 'edit' ? 'Preview' : 'Keep editing'}
    </button>
    <button type="button" onclick={onAddToCart}>{primaryLabel}</button>
  </div>
</div>

<style>
  .field .occasion-select {
    appearance: none;
    padding-right: 40px;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none'%3E%3Cpath d='m4 6 4 4 4-4' stroke='%234d4a46' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
    background-position: right 14px center;
    background-repeat: no-repeat;
    background-size: 16px;
  }

  @media (forced-colors: active) {
    .field .occasion-select {
      appearance: auto;
      background-image: none;
    }
  }
</style>
