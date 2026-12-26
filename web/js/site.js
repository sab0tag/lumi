// Поведінка вхідної сторінки сайту (site.html). Напис кнопки й перелік "що буде далі" — з каталогу й чинного профілю.
import { FUTURE } from './catalog.js';
import { enterGuest, enterStory, hasStoryProgress, book1Done } from './site-access.js';

const $ = (id) => document.getElementById(id);

$('guest').onclick = enterGuest;
$('story').onclick = enterStory;
$('story').textContent = book1Done() ? 'Знову в Книгу I' : hasStoryProgress() ? 'Продовжити історію' : 'Почати Книгу I';

$('cards').innerHTML = FUTURE.map((f) => `<div class="card"><b>${f.name}</b><p>${f.tease}</p><span>задумано</span></div>`).join('');
