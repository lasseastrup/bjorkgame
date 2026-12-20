const labels = { food: 'Kanin og gulerod', water: 'Kat og vand', boxes: 'En kasse med mad', muffin: 'Muffin', boble: 'Boble', mos: 'Mos', sol: 'Sol', luna: 'Skyggehorn', bubble: 'Fang med en boble', drone: 'Drone', hide: 'Gem dig', shop: 'Butik', forest: 'Skov', cage: 'Monsterbur' };
export function picture(name, decorative = false) {
  return `<img class="picture" src="${import.meta.env.BASE_URL}pictures/${name}.svg" alt="${decorative ? '' : labels[name] || ''}" draggable="false" />`;
}
