import type { KeyboardEvent } from 'react';

/**
 * Champ de messagerie : Entrée envoie, Maj + Entrée revient à la ligne.
 * On ignore Entrée pendant une composition de texte (accents, saisie asiatique, dictée).
 */
export function submitOnEnter(e: KeyboardEvent<HTMLTextAreaElement>) {
  if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
  e.preventDefault();
  if (e.currentTarget.value.trim()) e.currentTarget.form?.requestSubmit();
}
