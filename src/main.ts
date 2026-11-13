import './ui/styles.css';
import { Game } from './game';

const container = document.getElementById('game')!;
const ui = document.getElementById('ui')!;

try {
  const game = new Game(container, ui);
  game.start();

  if (import.meta.env.DEV) {
    // Geliştirme kolaylığı: konsoldan erişim ve ?autostart ile menüyü atlama
    (window as unknown as { game: Game }).game = game;
    if (new URLSearchParams(location.search).has('autostart')) game.newGame();
  }
} catch (err) {
  console.error(err);
  const box = document.createElement('div');
  box.className = 'fatal';
  box.textContent = `Oyun başlatılamadı: ${err instanceof Error ? err.message : String(err)}. Tarayıcında WebGL açık mı?`;
  document.body.appendChild(box);
}
