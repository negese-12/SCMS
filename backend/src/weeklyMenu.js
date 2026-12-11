export const WEEKLY_MENU = [
  {
    day: 'Monday',
    meals: {
      breakfast: '100g Bread & Rice + Tea',
      lunch: 'Full Injera with Red Misir Wot',
      dinner: '150g Bread with Half Injera & Red Split Pea Wot'
    }
  },
  {
    day: 'Tuesday',
    meals: {
      breakfast: '100g Bread & Firfir + Tea',
      lunch: 'Full Injera with Red Shiro',
      dinner: 'Full Injera / Kita with Red Misir Wot'
    }
  },
  {
    day: 'Wednesday',
    meals: {
      breakfast: '150g Bread + Tea',
      lunch: 'Full Injera with Nutritious Misir Wot',
      dinner: 'Full Injera with Red Split Pea Wot'
    }
  },
  {
    day: 'Thursday',
    meals: {
      breakfast: '100g Bread & Rice + Tea',
      lunch: 'Full Injera with Red Split Pea Wot',
      dinner: '150g Bread with Half Injera & Red Split Pea Wot'
    }
  },
  {
    day: 'Friday',
    meals: {
      breakfast: '100g Bread & Firfir + Tea',
      lunch: 'Full Injera with Red Split Pea Wot',
      dinner: 'Full Injera with Red Split Pea Wot'
    }
  },
  {
    day: 'Saturday',
    meals: {
      breakfast: '100g Bread & Rice + Tea',
      lunch: 'Full Injera with Red Shiro',
      dinner: 'Full Injera / Kita with Red Potato Wot'
    }
  },
  {
    day: 'Sunday',
    meals: {
      breakfast: '100g Bread & Firfir + Tea',
      lunch: 'Full Injera with Nutritious Split Pea Wot',
      dinner: 'Full Injera with Red Misir Wot'
    }
  }
];

export function getWeeklyMenuRows() {
  return WEEKLY_MENU.flatMap(day =>
    Object.entries(day.meals).map(([meal_type, dish_name]) => ({
      day_of_week: day.day,
      meal_type,
      dish_name,
      description: `${day.day} recurring cafeteria schedule`
    }))
  );
}
