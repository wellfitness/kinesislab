// Expresiones de Sin Vocales por tema. Ninguna comparte pista con otra.
(() => {
  const PHRASES = {
    comida: [
      'Tortilla de patatas', 'Perro caliente', 'Croquetas de jamón', 'Gazpacho andaluz', 'Arroz con leche',
      'Paella valenciana', 'Churros con chocolate', 'Ensaladilla rusa', 'Pan con tomate', 'Huevos fritos',
      'Lentejas con chorizo', 'Queso manchego', 'Macedonia de frutas', 'Calamares a la romana', 'Flan de huevo',
      'Café con leche', 'Pimientos rellenos', 'Sopa de fideos', 'Bocadillo de atún', 'Tarta de manzana',
      'Albóndigas en salsa', 'Boquerones en vinagre', 'Pulpo a la gallega', 'Torrijas de Semana Santa', 'Helado de vainilla'
    ],
    dichos: [
      'Más vale tarde que nunca', 'Dar en el clavo', 'Estar en las nubes', 'Ponerse las pilas', 'Tirar la toalla',
      'Meter la pata', 'Costar un ojo de la cara', 'Tomar el pelo', 'Quedarse en blanco', 'Ser pan comido',
      'Echar una mano', 'Irse por las ramas', 'Dormir como un tronco', 'No tener pelos en la lengua', 'Hablar por los codos',
      'Buscarle tres pies al gato', 'Llover a cántaros', 'Ahogarse en un vaso de agua', 'Perro ladrador, poco mordedor', 'A quien madruga, Dios le ayuda',
      'Quien ríe el último ríe mejor', 'Dejar plantado', 'Estar como una cabra', 'Matar el gusanillo', 'Ir de punta en blanco'
    ],
    cine: [
      'Lo que el viento se llevó', 'Casablanca', 'Sonrisas y lágrimas', 'Mary Poppins', 'Con faldas y a lo loco',
      'El padrino', 'Tiburón', 'Volver a empezar', 'Cantando bajo la lluvia', 'La guerra de las galaxias',
      'Bienvenido, Mister Marshall', 'Mujercitas', 'Titanic', 'Parque Jurásico', 'La vida es bella',
      'El mago de Oz', 'Memorias de África', 'Dirty Dancing', 'Desayuno con diamantes', 'Doctor Zhivago',
      'Vacaciones en Roma', 'Los diez mandamientos', 'Pretty Woman', 'La gran familia', 'Regreso al futuro'
    ],
    lugares: [
      'La Alhambra de Granada', 'Sagrada Familia', 'Torre Eiffel', 'Puerta del Sol', 'Camino de Santiago',
      'Acueducto de Segovia', 'Islas Canarias', 'Muralla china', 'Estatua de la Libertad', 'Picos de Europa',
      'Playa de la Concha', 'Buenos Aires', 'Pirámides de Egipto', 'Mezquita de Córdoba', 'Canales de Venecia',
      'Museo del Prado', 'Sierra Nevada', 'Parque del Retiro', 'Lagos de Covadonga', 'Cataratas del Niágara',
      'Plaza Mayor', 'Giralda de Sevilla', 'Coliseo romano', 'Selva amazónica', 'Desierto del Sáhara'
    ],
    casa: [
      'Tabla de planchar', 'Cepillo de dientes', 'Mando a distancia', 'Bombilla fundida', 'Olla exprés',
      'Máquina de coser', 'Cortina de ducha', 'Mesilla de noche', 'Zapatillas de andar por casa', 'Reloj de cuco',
      'Cubo de la basura', 'Funda del sofá', 'Lavadora', 'Pinzas de la ropa', 'Sacacorchos',
      'Álbum de fotos', 'Botiquín', 'Manta de cuadros', 'Llaves del coche', 'Secador de pelo',
      'Costurero', 'Jarrón con flores', 'Felpudo de la entrada', 'Paño de cocina', 'Perchero'
    ],
    ocio: [
      'Partida de dominó', 'Montar en bicicleta', 'Jugar a las cartas', 'Bailar un pasodoble', 'Pasear al perro',
      'Hacer crucigramas', 'Nadar en la piscina', 'Fiesta de cumpleaños', 'Excursión al monte', 'Concierto de verano',
      'Regar las plantas', 'Verbena del pueblo', 'Coro de villancicos', 'Clase de pintura', 'Merienda con amigas',
      'Escuchar la radio', 'Partido de tenis', 'Juego de la oca', 'Lotería de Navidad', 'Carnaval de Cádiz',
      'Función de teatro', 'Cantar en la ducha', 'Leer una novela', 'Saltar a la comba', 'Columpio del parque'
    ]
  };

  const strip = text => text
    .replace(/[aeiouáéíóúü]/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleUpperCase('es');

  window.SinVocales = { PHRASES, strip };
})();
