const theme = document.body.dataset.theme || 'cobalt'
const heroImages = {
  cobalt: '/templates/modern/assets/modern-couple-DibzADZ7.jpg',
  botanical: '/templates/playful/assets/couple-walk-C0r5aIvg.jpg',
  midnight: '/templates/luxury/assets/reception-table-CIBkfnPF.jpg',
  strawberry: '/templates/playful/assets/couple-walk-C0r5aIvg.jpg',
  form: '/templates/modern/assets/modern-couple-DibzADZ7.jpg',
  gazette: '/templates/luxury/assets/couple-walk-C0r5aIvg.jpg',
  noir: '/templates/noir/noir-hero-v2.png',
  vesper: '/templates/vesper/black-tie-cover.jpg',
  silver: '/templates/silver/black-tie-cover.jpg',
  sable: '/templates/sable/black-tie-cover.jpg',
  meridian: '/templates/meridian/black-tie-cover.jpg',
  afterglow: '/templates/afterglow/candlelit-toast.jpg',
  party: '/templates/luxury/assets/reception-table-CIBkfnPF.jpg',
  evergreen: '/templates/luxury/assets/reception-table-CIBkfnPF.jpg',
  riviera: '/templates/luxury/assets/reception-table-CIBkfnPF.jpg',
  kiln: '/templates/modern/assets/modern-couple-DibzADZ7.jpg',
  monument: '/templates/monument/monument-hero.png',
}
const heroAlts = {
  cobalt: 'Two people walking together',
  botanical: 'Two people outdoors together',
  midnight: 'An elegant table prepared for a celebration',
  strawberry: 'Two people outdoors together',
  form: 'Two people outdoors together',
  gazette: 'Two people walking together',
  noir: 'A couple in formal wedding attire walking through a limestone hall',
  vesper: 'A couple in formal wedding attire pausing on a gallery staircase',
  silver: 'A couple in formal wedding attire walking through a sunlit colonnade',
  sable: 'A couple in formal wedding attire walking through a walnut-paneled reception room',
  meridian: 'A couple in formal wedding attire on a waterfront terrace at dusk',
  afterglow: 'Guests raising coupe glasses together at a candlelit celebration',
  party: 'A table set for a celebration',
  evergreen: 'A table set for an evening celebration',
  riviera: 'A table set for a celebration',
  kiln: 'A couple walking up an architectural staircase',
  monument: 'A newlywed couple walking through monumental coastal architecture',
}

document.body.innerHTML = `
  <a class="skip-link" href="#main">Skip to invitation</a>
  <header class="site-nav">
    <a class="luxury-brand" href="#main" aria-label="Alex and Jamie"><span>A <i>&amp;</i> J</span><small>Limassol · 20 · 09 · 2026</small></a>
    <nav aria-label="Invitation navigation"><a href="#story">Story</a><a href="#schedule">Schedule</a><a href="#faq">Details</a><a class="nav-rsvp" href="#rsvp">RSVP</a></nav>
    ${theme === 'gazette' ? '<p class="paper-masthead">The Occasion Gazette</p>' : ''}
  </header>
  <main id="main">
    <section class="hero" aria-labelledby="couple-names"><div class="hero-grid">
      <div class="hero-copy"><p class="eyebrow">An invitation to celebrate</p><h1 id="couple-names"><span>Alex</span><i>&amp;</i><span>Jamie</span></h1><time class="hero-date" datetime="2026-09-20T18:30"><span>Sunday, 20 September 2026</span><span>6:30 PM</span></time></div>
      <div class="hero-visual"><figure class="hero-photo"><img src="${heroImages[theme]}" alt="${heroAlts[theme]}" /><figcaption><span>A &amp; J</span><span>Limassol · 2026</span></figcaption><span class="hero-photo__number">A · J</span></figure></div>
    </div></section>
    <section class="countdown-block" aria-label="Celebration countdown"><div class="shell"><p class="eyebrow">Until the celebration</p><div class="countdown-grid"><div class="countdown-unit"><strong>120</strong><span>Days</span></div><div class="countdown-unit"><strong>08</strong><span>Hours</span></div><div class="countdown-unit"><strong>42</strong><span>Minutes</span></div><div class="countdown-unit"><strong>16</strong><span>Seconds</span></div></div></div></section>
    <section class="invitation-section" id="story" aria-labelledby="invitation-title"><div class="shell invitation-layout">
      <div class="invitation-copy"><p class="eyebrow">A little note</p><h2 class="display" id="invitation-title">A day worth sharing.</h2><p class="large-copy">We would love you to join us for a meaningful occasion filled with good company, warm conversation and lasting memories.</p></div>
      <aside class="parents-block" aria-label="Our families"><p>Together with our families</p><div class="parents-list"><div><span>First family</span><strong>The Georgiou Family</strong></div><div><span>Second family</span><strong>The Nicolaou Family</strong></div></div></aside>
    </div></section>
    <section class="timeline-section" id="schedule" aria-labelledby="timeline-title"><div class="shell">
      <header class="section-header section-header--split"><div><p class="eyebrow">Sunday, 20 September 2026</p><h2 class="display" id="timeline-title">The schedule</h2></div><p>A thoughtful flow with time to arrive, connect and celebrate together.</p></header>
      <div class="timeline-list">
        <article class="timeline-item"><time class="timeline-time">6:30 PM</time><div class="timeline-marker"><span>01</span></div><div class="timeline-content"><h3>Welcome</h3><p class="timeline-place">Main entrance</p><p class="timeline-address">The celebration venue</p><a href="#map">View map</a></div></article>
        <article class="timeline-item"><time class="timeline-time">7:00 PM</time><div class="timeline-marker"><span>02</span></div><div class="timeline-content"><h3>Main moment</h3><p class="timeline-place">The courtyard</p><p class="timeline-address">The celebration venue</p><a href="#map">View map</a></div></article>
        <article class="timeline-item"><time class="timeline-time">8:00 PM</time><div class="timeline-marker"><span>03</span></div><div class="timeline-content"><h3>Dinner &amp; celebration</h3><p class="timeline-place">The main room</p><p class="timeline-address">Limassol, Cyprus</p><a href="#map">View map</a></div></article>
      </div>
    </div></section>
    <section class="rsvp-section" id="rsvp" aria-labelledby="rsvp-title"><div class="shell rsvp-wrap">
      <div class="rsvp-intro"><p class="eyebrow">Kindly respond</p><h2 class="display" id="rsvp-title">Will you join us?</h2><p class="rsvp-deadline">Please reply by 20 August. We look forward to celebrating with you.</p></div>
      <form class="rsvp-form"><label>Your name<input name="name" autocomplete="name" required /></label><label>Will you attend?<select name="attendance"><option>Happy to attend</option><option>Sorry to miss it</option></select></label><label>Number of guests<input name="guests" type="number" min="1" max="10" value="1" /></label><label>A note for the hosts<textarea name="note" placeholder="Dietary needs or a message"></textarea></label><button type="submit">Send response</button><p class="form-note" role="status">Thank you. Your response is ready.</p></form><aside class="contact-card" hidden></aside>
    </div></section>
    <section class="faq-section" id="faq" aria-labelledby="faq-title"><div class="shell faq-layout">
      <div class="faq-heading"><p class="eyebrow">Good to know</p><h2 class="display" id="faq-title">The details</h2></div>
      <div class="accordion-list"><div><details><summary><span>What should I wear?</span></summary><div class="accordion-content__inner"><p>Choose something that makes you feel comfortable and ready to celebrate.</p></div></details></div><div><details><summary><span>May I bring a guest?</span></summary><div class="accordion-content__inner"><p>Your invitation includes the number of places reserved for your party.</p></div></details></div><div><details><summary><span>Where can I park?</span></summary><div class="accordion-content__inner"><p>Arrival and parking details will be shared with guests before the event.</p></div></details></div></div>
    </div></section>
    <section class="gallery-section" aria-labelledby="gallery-title"><div class="shell">
      <header class="gallery-heading"><div><p class="eyebrow">Collected moments</p><h2 class="display" id="gallery-title">A glimpse</h2></div><p>A few favourite memories gathered here, with many more still to come.</p></header>
      <div class="slideshow" aria-label="Collected moments"><div class="slideshow-frame"><img src="/templates/luxury/assets/modern-couple-DibzADZ7.jpg" alt="People together" /><img src="/templates/luxury/assets/reception-table-CIBkfnPF.jpg" alt="A celebration table" /><img src="/templates/luxury/assets/wedding-rings-B1FURM66.jpg" alt="A celebration detail" /></div></div><div class="slide-dots" aria-label="Collected moments"><span></span><span></span><span></span></div>
    </div></section>
  </main>
  <footer><div class="footer-monogram">A <i>&amp;</i> J</div><p>Save the date</p><p>20 · 09 · 2026</p><p>We cannot wait to welcome you and celebrate together.</p></footer>
`

document.querySelector('.rsvp-form')?.addEventListener('submit', (event) => {
  event.preventDefault()
  event.currentTarget.querySelector('.form-note').style.display = 'block'
})
