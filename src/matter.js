// What can be in the tank.
//   dye    what a metre of it takes out of red, green and blue light
//   milk   how cloudy it is; body: the colour of a cloudy or metal one; froth: how white it turns where it is hit
//   thick  kinematic viscosity, m^2/s: how much each layer drags the next along
//   ink    its colour in the drawings
export const MATTER = {
  water: { name: 'Water', dye: [19, 6.0, 1.35], body: [0.55, 0.78, 0.95], milk: 0, metal: 0, froth: 0.16, thick: 0, ink: '#4da3ff', dark: '#0057b8' },
  coffee: { name: 'Coffee', dye: [16, 42, 95], body: [0.2, 0.09, 0.03], milk: 0, metal: 0, froth: 0.1, thick: 0, ink: '#c98a4b', dark: '#6b3a12' },
  honey: { name: 'Honey', dye: [1.2, 9, 60], body: [0.95, 0.6, 0.12], milk: 0.8, metal: 0, froth: 0, thick: 0.007, ink: '#f2a81d', dark: '#a86400' },
  mercury: { name: 'Mercury', dye: [0, 0, 0], body: [0.82, 0.83, 0.85], milk: 0, metal: 1, froth: 0, thick: 0, ink: '#c4ccd2', dark: '#59646c' }
}
