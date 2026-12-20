<script>
  import { getOccasion, templates } from '../catalog.js'
  import LogoMark from './LogoMark.svelte'
  import ExactTemplateFrame from './ExactTemplateFrame.svelte'
  import HeroShowcase from './HeroShowcase.svelte'
  import PlansPage from './PlansPage.svelte'
  import ContactModal from './ContactModal.svelte'
  import '../../storefront.css'

  const websiteFeatures = [
    { title: 'Event information', detail: 'Keep every date, time and venue detail together.' },
    { title: 'RSVP', detail: 'Collect guest replies in one simple place.' },
    { title: 'Countdown & calendar', detail: 'Build anticipation and let guests save the date.' },
    { title: 'Maps & directions', detail: 'Help everyone get exactly where they need to be.' },
    { title: 'Guest photo uploads', detail: 'Let guests add their favourite moments from any phone.' },
    { title: 'Multiple languages', detail: 'Welcome every guest in the language that suits them.' },
    { title: 'Easy group sharing', detail: 'Share one link with family, friends and group chats.' },
    { title: 'FAQs', detail: 'Answer the common questions before they are asked.' },
  ]

  const dashboardFeatures = [
    { title: 'Seating arrangement', detail: 'Arrange tables and place guests with ease.' },
    { title: 'Attendance', detail: 'See attending, declined and pending replies at a glance.' },
    { title: 'Gifts', detail: 'Keep gift details organised in one place.' },
    { title: 'Photos', detail: 'Review and manage guest uploads from your dashboard.' },
    { title: 'Vendors', detail: 'Keep supplier contacts, services and details close at hand.' },
    { title: 'Messages', detail: 'Send updates and keep guest conversations together.' },
    { title: 'Music', detail: 'Organise the soundtrack for every moment of your event.' },
    { title: 'Notes & calendar', detail: 'Capture ideas and keep important dates on schedule.' },
  ]

  let { selectedOccasionId, signedIn = false, onCustomize, onPreview, onAccountAccess, onSignOut, onBuyPlan } = $props()

  let selectedOccasion = $derived(getOccasion(selectedOccasionId))
  let templateTrack
  let contactOpen = $state(false)

  function reveal(node, options = {}) {
    const delay = options.delay ?? 0
    node.style.setProperty('--reveal-delay', `${delay}ms`)

    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      node.classList.add('is-visible')
      return
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        node.classList.add('is-visible')
        observer.disconnect()
      },
      { threshold: 0.12, rootMargin: '0px 0px -7% 0px' },
    )

    observer.observe(node)
    return { destroy: () => observer.disconnect() }
  }

  function scrollTemplates(direction) {
    if (!templateTrack) return
    templateTrack.scrollBy({
      left: direction * templateTrack.clientWidth * 0.82,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    })
  }
</script>

<div class="storefront" id="top">
  <a class="skip-link" href="#main-content">Skip to content</a>

  <header class="storefront-header">
    <div class="storefront-shell storefront-header__inner">
      <a class="brand storefront-brand" href="#top" aria-label="ourmoments.io home">
        <LogoMark />
        <span>ourmoments<span>.io</span></span>
      </a>

      <nav class="storefront-nav" aria-label="Main navigation">
        <a href="#templates">Templates</a>
        <a href="#product-preview">Live demo</a>
        <a href="#plans">Plans</a>
      </nav>

      <div class="storefront-account-actions">
        <button class="storefront-button storefront-button--outline storefront-account" type="button" onclick={onAccountAccess}>My account</button>
        {#if signedIn}<button class="storefront-sign-out" type="button" onclick={onSignOut}>Sign out</button>{/if}
      </div>
    </div>
  </header>

  <main id="main-content" tabindex="-1">
    <section class="storefront-hero storefront-shell" aria-labelledby="home-hero-title">
      <div class="storefront-hero__copy">
        <h1 id="home-hero-title">Invite beautifully.<br /><em>Plan effortlessly.</em></h1>
        <p class="storefront-hero__description">Create and share your event website, collect RSVPs, then manage guests and seating from one private dashboard.</p>
        <div class="storefront-hero__actions">
          <a class="storefront-button storefront-button--ink" href="#templates">Explore templates <span aria-hidden="true">→</span></a>
        </div>
      </div>
      <HeroShowcase />
    </section>

    <section class="storefront-product" aria-label="Website and dashboard features">
      <div class="storefront-shell storefront-product__layout">
        <div class="storefront-product__panel storefront-reveal" id="website-includes" use:reveal>
          <p class="storefront-kicker">For your guests</p>
          <h2 class="storefront-heading">A beautiful guest experience</h2>
          <dl>
            {#each websiteFeatures as feature}
              <div><dt>{feature.title}</dt><dd>{feature.detail}</dd></div>
            {/each}
          </dl>
        </div>

        <div class="storefront-product__panel storefront-reveal" id="dashboard-includes" use:reveal={{ delay: 100 }}>
          <p class="storefront-kicker">For you</p>
          <h2 class="storefront-heading">Everything, beautifully organised</h2>
          <dl>
            {#each dashboardFeatures as feature}
              <div><dt>{feature.title}</dt><dd>{feature.detail}</dd></div>
            {/each}
          </dl>
        </div>
      </div>
    </section>

    <section class="template-section" id="templates" aria-labelledby="template-heading">
      <div class="section-shell">
        <div class="section-intro template-intro storefront-reveal" use:reveal>
          <div>
            <p class="overline overline--light"><span></span> The collection</p>
            <h2 id="template-heading">Find a look that<br /><em>feels like you.</em></h2>
          </div>
          <div class="template-carousel-controls" role="group" aria-label="Template carousel controls">
            <button type="button" onclick={() => scrollTemplates(-1)} aria-label="Show previous templates">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
            </button>
            <button type="button" onclick={() => scrollTemplates(1)} aria-label="Show more templates">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
            </button>
          </div>
        </div>

        <div class="template-grid storefront-reveal" bind:this={templateTrack} role="region" aria-label="Invitation templates" use:reveal={{ delay: 80 }}>
          {#each templates as template, index (template.id)}
            {@const previewOccasion = template.featuredOccasionId ? getOccasion(template.featuredOccasionId) : selectedOccasion}
            <article class="template-card">
              <div class="template-card__preview">
                <ExactTemplateFrame
                  draft={{
                    occasionId: previewOccasion.id,
                    templateId: template.id,
                    ...structuredClone(previewOccasion.defaults),
                    sections: { story: true, schedule: true, rsvp: true, faq: true, gallery: true },
                  }}
                  showChrome={false}
                  thumbnail={true}
                  title={`${template.name} exact template thumbnail`}
                />
                <button class="preview-pill" type="button" onclick={() => onPreview(template.id)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
                    <circle cx="12" cy="12" r="2.5" />
                  </svg>
                  Preview
                </button>
              </div>

              <div class="template-card__body">
                <div class="template-meta">
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <div>
                    <h3>{template.name}</h3>
                  </div>
                </div>
                <div class="template-actions">
                  <button class="button button--cream" type="button" onclick={() => onCustomize(template.id)}>
                    Use this design <span aria-hidden="true">→</span>
                  </button>
                </div>
              </div>
            </article>
          {/each}
        </div>
      </div>
    </section>

    <section class="storefront-how" id="how-it-works" aria-labelledby="how-heading">
      <div class="storefront-shell storefront-how__layout">
        <div class="storefront-how__copy storefront-reveal" use:reveal>
          <p class="storefront-kicker">How it works</p>
          <h2 class="storefront-heading" id="how-heading">From idea to invitation<br />in <em>three effortless steps.</em></h2>
          <a class="storefront-text-link" href="#templates">Create your invitation <span aria-hidden="true">→</span></a>
        </div>
        <ol class="storefront-steps storefront-reveal" use:reveal={{ delay: 100 }}>
          <li><div><h3>Create your invitation</h3><p>Choose a design and make it yours in the live editor.</p></div></li>
          <li><div><h3>Choose your plan</h3><p>Compare what’s included and review your invitation at checkout.</p></div></li>
          <li><div><h3>Open your dashboard</h3><p>Manage replies, organise your guest list, and plan the seating.</p></div></li>
        </ol>
      </div>
    </section>

    <div class="storefront-plans storefront-reveal" use:reveal><PlansPage {onBuyPlan} /></div>
  </main>

  <footer class="storefront-footer">
    <div class="storefront-shell storefront-footer__inner storefront-reveal" use:reveal>
      <a class="brand storefront-brand" href="#top" aria-label="ourmoments.io home">
        <LogoMark />
        <span>ourmoments<span>.io</span></span>
      </a>
      <nav aria-label="Footer navigation">
        <a href="#templates">Templates</a>
        <a href="#product-preview">Live demo</a>
        <a href="#plans">Plans</a>
        <button type="button" onclick={() => (contactOpen = true)}>Contact</button>
      </nav>
      <small>© {new Date().getFullYear()} ourmoments.io</small>
    </div>
  </footer>

  {#if contactOpen}<ContactModal onClose={() => (contactOpen = false)} />{/if}
</div>
