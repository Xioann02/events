<script>
  import ArrowDownIcon from 'phosphor-svelte/lib/ArrowDownIcon'
  import ArrowsDownUpIcon from 'phosphor-svelte/lib/ArrowsDownUpIcon'
  import ArrowUpIcon from 'phosphor-svelte/lib/ArrowUpIcon'

  let { direction = 'none' } = $props()
</script>

{#if direction === 'asc'}
  <ArrowUpIcon size={13} weight="light" aria-hidden="true" />
{:else if direction === 'desc'}
  <ArrowDownIcon size={13} weight="light" aria-hidden="true" />
{:else}
  <ArrowsDownUpIcon size={13} weight="light" aria-hidden="true" />
{/if}
