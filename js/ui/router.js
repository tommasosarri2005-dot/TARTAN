/** Decide quale delle quattro schermate si vede, o le domande iniziali. */
import { state } from '../state.js';
import { $, $$, markActive } from './dom.js';

const TAB_ORDER = ['home', 'calendar', 'stats', 'plans'];
const views = {};
let onboardingView = null;
let currentTab = 'home';
let pageAnimation = '';

export function registerViews(tabs, onboarding) {
  Object.assign(views, tabs);
  onboardingView = onboarding;
  $$('#tabs [data-tab]').forEach((button) => {
    button.onclick = () => switchTab(button.dataset.tab);
  });
  addEventListener('resize', moveTabPill);
}

export function render() {
  if (!state.profile) {
    $('#tabs').style.display = 'none';
    onboardingView.render();
    return;
  }
  $('#tabs').style.display = '';
  markActive('#tabs [data-tab]', (data) => data.tab === currentTab);
  views[currentTab].render();
  requestAnimationFrame(moveTabPill);
}

/** Scrive la schermata, con l'animazione decisa da chi ha cambiato pagina. */
export function showPage(html) {
  $('#app').innerHTML = html;
  if (pageAnimation) $('#app .view')?.classList.add(pageAnimation);
  pageAnimation = '';
}

export function renderSliding(direction) {
  pageAnimation = `slide-from-${direction}`;
  render();
}

export const scrollToTop = () => {
  $('#app').scrollTop = 0;
};

export function switchTab(tab) {
  if (tab === currentTab) {
    $('#app').scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  const isForward = TAB_ORDER.indexOf(tab) > TAB_ORDER.indexOf(currentTab);
  views[currentTab].reset?.();
  currentTab = tab;
  scrollToTop();
  renderSliding(isForward ? 'right' : 'left');
}

/** L'evidenziatore che scorre dietro l'icona attiva. */
function moveTabPill() {
  const button = $('#tabs .is-active');
  const pill = $('#tabs .tab-pill');
  if (!button || !pill) return;
  pill.style.width = `${button.offsetWidth}px`;
  pill.style.transform = `translateX(${button.offsetLeft}px)`;
}
