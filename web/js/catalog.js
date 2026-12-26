// Каталог сайту: книги й місцевості зі стабільними ідентифікаторами. Чиста логіка, без Three.js.
// Додати нову книгу чи кімнату — дописати рядок тут; навігацію сайту переписувати не треба.
import { STOPS } from './road.js';
import { VALLEY } from './mission.js';

/** Книга I — єдина, що існує: уся вже зроблена гра (долина й макети мап). */
export const BOOKS = [{ id: 'book-1', kind: 'book', name: 'Книга I. Долина, що прокидається', url: 'index.html' }];

/** Місцевості книги I в порядку дороги (`road.js`): долина, далі STOPS. Імена беремо з `mission.js`, щоб не тримати другий список назв. */
export const PLACES = [
  { id: 'valley', kind: 'place', name: VALLEY.name, bookId: 'book-1' },
  ...STOPS.map((s) => ({ id: s.id, kind: 'place', name: s.M.name, bookId: 'book-1' })),
];

/** Майбутні розділи сайту: видно, куди росте світ, але клікабельних пустишок немає. */
export const FUTURE = [
  { id: 'book-2', kind: 'book', name: 'Книга II', tease: 'Наступна глава історії Лумі.' },
  { id: 'book-3', kind: 'book', name: 'Книга III', tease: 'Ще одна глава, далі обрію.' },
  { id: 'book-4', kind: 'book', name: 'Книга IV', tease: 'Остання глава великої історії.' },
  { id: 'isle-own', kind: 'room', name: 'Особистий острів', tease: 'Місце, яке Лумі зробить своїм.' },
  { id: 'home', kind: 'room', name: 'Дім', tease: 'Стіни, які можна прикрасити.' },
  { id: 'garden', kind: 'room', name: 'Сад', tease: 'Рослини, які можна виростити самому.' },
  { id: 'wardrobe', kind: 'room', name: 'Гардероб', tease: 'Одяг для Лумі на кожен настрій.' },
];

export const placeById = (id) => PLACES.find((p) => p.id === id);
