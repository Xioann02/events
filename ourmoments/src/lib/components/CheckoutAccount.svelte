<script>
  import BookingSteps from './BookingSteps.svelte'

  let { item, plan, existingAccount, error, onBack, onEdit, onComplete } = $props()

  let firstName = $state('')
  let lastName = $state('')
  let email = $state('')

  function submit(event) {
    event.preventDefault()
    onComplete(existingAccount ?? {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim(),
    })
  }
</script>

<BookingSteps step={3} backLabel="Back to plans" {onBack} />

<main class="checkout-page">
  <div class="checkout-layout">
    <section class="checkout-main" aria-labelledby="checkout-title">
      <div class="checkout-copy">
        <span>Demo checkout</span>
        <h1 id="checkout-title">Review your order.</h1>
        <p>Complete the demo to open your event dashboard. Your invitation and planning data are saved in this browser.</p>
      </div>
      <form class="checkout-form" onsubmit={submit}>
        {#if existingAccount}
          <p>Continue as <strong>{existingAccount.firstName} {existingAccount.lastName}</strong> ({existingAccount.email}).</p>
        {:else}
          <div class="checkout-form-row">
            <label><span>First name</span><input bind:value={firstName} autocomplete="given-name" pattern=".*\S.*" required /></label>
            <label><span>Last name</span><input bind:value={lastName} autocomplete="family-name" pattern=".*\S.*" required /></label>
          </div>
          <label><span>Email address</span><input bind:value={email} type="email" autocomplete="email" required /></label>
        {/if}
        {#if error}<p class="checkout-error" role="alert">{error}</p>{/if}
        <button class="checkout-submit" type="submit">Complete demo order <span aria-hidden="true">→</span></button>
        <p class="checkout-demo-note">No payment will be charged.</p>
      </form>
    </section>

    <aside class="checkout-summary" aria-label="Order summary">
      <span>Your order</span>
      <div class="checkout-items">
        <article>
          <div class={`cart-item__art cart-item__art--${item.templateId}`}><span>{item.title}</span><i>{item.occasionName}</i></div>
          <p><strong>{item.title}</strong><span>{item.templateName} · {item.occasionName}</span><button class="checkout-edit" type="button" onclick={onEdit}>Edit design</button></p>
        </article>
      </div>
      <div class="checkout-included">
        <span>{plan.name} includes</span>
        <ul>{#each plan.features as feature}<li><i aria-hidden="true">✓</i> {feature}</li>{/each}</ul>
      </div>
      <div class="checkout-total"><span>{plan.name}<small>One-time plan price</small></span><strong>€{item.price}</strong></div>
    </aside>
  </div>
</main>

<style>
  .checkout-page {
    max-width: 1100px;
    margin: clamp(20px, 5vw, 60px) auto;
    padding-inline: var(--page-gutter);
  }

  .checkout-layout {
    min-height: 0;
    overflow: hidden;
    border: 1px solid var(--line);
    border-radius: var(--radius-md);
  }

  .checkout-items article {
    grid-template-columns: 82px minmax(0, 1fr);
    overflow-wrap: anywhere;
  }

  .checkout-edit {
    width: fit-content;
    padding: 4px 0;
    border: 0;
    background: transparent;
    font-size: .79rem;
    text-decoration: underline;
  }
</style>
