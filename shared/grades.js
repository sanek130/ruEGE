/** Прогноз среднего балла при одинаковом весе будущих работ. */
export function gradePlan(current, future, target) {
  const weight = current.reduce((sum, row) => sum + row.weight, 0);
  const points = current.reduce((sum, row) => sum + row.grade * row.weight, 0);
  const average = weight ? points / weight : null;
  const totalWeight = weight + future.count * future.weight;
  const minimum = totalWeight ? Math.max(0, Math.ceil((target * totalWeight - points) / future.weight - 1e-9)) : 0;
  const scenarios = [];
  if (totalWeight && minimum <= future.count * 5) {
    for (let fives = 0; fives <= future.count; fives++) {
      const fours = Math.max(0, minimum - (3 * future.count + 2 * fives));
      if (fours + fives > future.count) continue;
      const threes = future.count - fives - fours;
      const projected = (points + future.weight * (5 * fives + 4 * fours + 3 * threes)) / totalWeight;
      scenarios.push({ fives, fours, threes, projected });
    }
  }
  return { average, minimum, neededPoints: minimum * future.weight, scenarios };
}
