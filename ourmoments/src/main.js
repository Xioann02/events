import { mount } from 'svelte'
import App from './App.svelte'
import './app.css'
import './editorial.css'
import './dashboard.css'

const target = document.getElementById('app')

if (window.parent !== window && new URLSearchParams(window.location.search).get('showcase') === 'dashboard') {
  const { default: ShowcaseDashboard } = await import('./lib/components/ShowcaseDashboard.svelte')
  mount(ShowcaseDashboard, { target })
} else {
  mount(App, { target })
}
