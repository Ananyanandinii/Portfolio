/**
 * CCatbot Couture Interactive Micro-Preview
 * Swaps canned CCatbot replies when clicking prompt chips.
 */
export function initCCatbotProject() {
  const ccatReply = document.getElementById('ccat-reply');
  if (!ccatReply) return;

  document.querySelectorAll('.ccat-prompt').forEach((btn) => {
    btn.addEventListener('click', () => {
      const text = btn.getAttribute('data-reply');
      ccatReply.innerHTML = `<span class="chat-bubble-author">Maison CCatbot · Atelier</span>${text}`;
    });
  });
}
