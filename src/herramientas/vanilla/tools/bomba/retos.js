/**
 * BombaRetos — lo que hay que decir en cada modo de La Bomba.
 * Cada categoría lleva una respuesta de ejemplo por letra, y las letras que
 * se reparten salen de ahí. Así ninguna letra es imposible.
 */
const BombaRetos = (() => {
  const FUSE_MIN_MS = 20000;
  const FUSE_MAX_MS = 45000;

  const EXAMPLES = {
    'Frutas': 'Albaricoque, Ciruela, Fresa, Granada, Higo, Limón, Manzana, Naranja, Piña, Sandía, Uva',
    'Verduras y hortalizas': 'Acelga, Berenjena, Calabacín, Espinaca, Judías verdes, Lechuga, Nabo, Pimiento, Repollo, Tomate, Zanahoria',
    'Animales de granja': 'Burro, Cerdo, Gallina, Oveja, Pato, Vaca',
    'Animales del bosque': 'Ardilla, Búho, Ciervo, Erizo, Jabalí, Lobo, Zorro',
    'Animales del mar': 'Atún, Ballena, Cangrejo, Delfín, Erizo, Medusa, Pulpo, Sardina, Tiburón',
    'Animales de la selva': 'Cocodrilo, Gorila, Jaguar, Loro, Mono, Serpiente, Tigre',
    'Aves': 'Águila, Buitre, Cigüeña, Gaviota, Loro, Paloma, Urraca',
    'Insectos y otros bichos': 'Abeja, Cucaracha, Escarabajo, Grillo, Hormiga, Mosca, Polilla, Saltamontes',
    'Colores': 'Amarillo, Blanco, Gris, Lila, Morado, Naranja, Rojo, Verde',
    'Ciudades de España': 'Almería, Badajoz, Cádiz, Granada, Huelva, León, Madrid, Oviedo, Palencia, Salamanca, Toledo, Valencia, Zaragoza',
    'Países de Europa': 'Alemania, Bélgica, Dinamarca, España, Francia, Grecia, Hungría, Italia, Noruega, Portugal, Suecia',
    'Países de América': 'Argentina, Bolivia, Chile, Ecuador, Guatemala, Honduras, México, Panamá, Uruguay, Venezuela',
    'Ríos de España': 'Duero, Ebro, Guadiana, Júcar, Miño, Segura, Tajo',
    'Cosas de la cocina': 'Batidora, Cazuela, Delantal, Espátula, Horno, Nevera, Olla, Plato, Sartén',
    'Cosas del baño': 'Bañera, Cepillo, Ducha, Espejo, Grifo, Jabón, Lavabo, Peine, Toalla',
    'Prendas de ropa': 'Abrigo, Blusa, Camisa, Falda, Jersey, Pantalón, Vestido',
    'Calzado y complementos': 'Alpargatas, Botas, Cinturón, Guantes, Pendientes, Sandalias, Zapatillas',
    'Profesiones': 'Albañil, Bombero, Camarera, Dentista, Enfermera, Fontanero, Jardinera, Médica, Panadero, Taxista, Veterinaria',
    'Deportes': 'Atletismo, Baloncesto, Ciclismo, Esquí, Fútbol, Golf, Natación, Remo, Tenis',
    'Instrumentos musicales': 'Acordeón, Batería, Clarinete, Flauta, Guitarra, Piano, Saxofón, Trompeta, Violín',
    'Flores': 'Amapola, Clavel, Dalia, Geranio, Hortensia, Jazmín, Lirio, Margarita, Rosa, Tulipán',
    'Árboles': 'Abeto, Ciprés, Encina, Haya, Limonero, Manzano, Olivo, Pino, Roble',
    'Platos de cuchara': 'Alubias, Cocido, Fabada, Gazpacho, Lentejas, Potaje, Sopa',
    'Postres': 'Arroz con leche, Bizcocho, Cuajada, Flan, Helado, Natillas, Tarta',
    'Cosas del desayuno': 'Aceite, Café, Galletas, Leche, Mermelada, Tostada, Zumo',
    'Bebidas': 'Agua, Batido, Café, Gaseosa, Horchata, Infusión, Leche, Refresco, Sidra, Vino, Zumo',
    'Embutidos y quesos': 'Butifarra, Chorizo, Jamón, Lomo, Manchego, Salchichón',
    'Hierbas y especias': 'Azafrán, Canela, Laurel, Menta, Orégano, Pimentón, Romero, Tomillo',
    'Pescados y mariscos': 'Almejas, Bacalao, Calamar, Gambas, Langostino, Merluza, Pulpo, Salmón',
    'Dulces y chucherías': 'Bombón, Caramelo, Gominola, Piruleta, Regaliz, Turrón',
    'Medios de transporte': 'Avión, Bicicleta, Coche, Furgoneta, Helicóptero, Metro, Patinete, Tren',
    'Herramientas': 'Alicates, Destornillador, Llave inglesa, Martillo, Sierra, Taladro',
    'Muebles': 'Armario, Butaca, Cama, Estantería, Mesa, Silla',
    'Cosas del salón': 'Alfombra, Cojín, Lámpara, Mando, Sofá, Televisor',
    'Cosas que llevas en el bolso': 'Abanico, Bolígrafo, Cartera, Gafas, Llaves, Móvil, Pañuelos',
    'Cosas que llevas a la playa': 'Bañador, Crema solar, Gafas, Libro, Nevera, Sombrilla, Toalla',
    'Cosas que llevas a la montaña': 'Agua, Bocadillo, Chubasquero, Gorra, Linterna, Mochila, Prismáticos',
    'Partes del cuerpo': 'Brazo, Cabeza, Dedo, Espalda, Hombro, Mano, Nariz, Pie, Rodilla, Tobillo',
    'Nombres de mujer': 'Ana, Beatriz, Carmen, Dolores, Eva, Francisca, Isabel, Lucía, María, Pilar, Rosa, Teresa',
    'Nombres de hombre': 'Antonio, Benito, Carlos, Daniel, Enrique, Fernando, Javier, Luis, Manuel, Pedro, Ramón, Tomás',
    'Apellidos': 'Álvarez, Blanco, Castro, Díaz, Fernández, García, Hernández, López, Martínez, Pérez, Romero, Sánchez, Torres',
    'Juegos de mesa y de cartas': 'Ajedrez, Brisca, Chinchón, Dominó, Mus, Oca, Parchís, Tute',
    'Cosas redondas': 'Aro, Balón, Canica, Luna, Moneda, Naranja, Pizza, Rueda',
    'Cosas verdes': 'Aceituna, Brócoli, Césped, Guisante, Lechuga, Pepino, Rana',
    'Cosas blancas': 'Arroz, Coliflor, Folio, Harina, Leche, Nieve, Sal',
    'Cosas rojas': 'Amapola, Cereza, Fresa, Rubí, Sangre, Tomate',
    'Cosas amarillas': 'Limón, Maíz, Plátano, Sol, Yema',
    'Cosas frías': 'Congelador, Granizado, Helado, Iglú, Nieve',
    'Cosas calientes': 'Brasa, Caldo, Estufa, Horno, Infusión, Plancha, Secador',
    'Cosas que huelen bien': 'Café, Incienso, Jabón, Lavanda, Pan, Rosa, Vainilla',
    'Cosas que pinchan': 'Aguja, Cactus, Erizo, Rosal, Tenedor',
    'Cosas que se abren y se cierran': 'Abanico, Bolso, Cajón, Libro, Maleta, Paraguas, Ventana',
    'Cosas que vuelan': 'Avión, Cometa, Dron, Globo, Helicóptero, Mariposa, Paloma',
    'Cosas de cristal': 'Botella, Copa, Espejo, Jarrón, Lupa, Ventana',
    'Cosas de madera': 'Armario, Barril, Cuchara, Lápiz, Mesa, Puerta, Silla',
    'Cosas de papel': 'Billete, Cuaderno, Libro, Mapa, Periódico, Servilleta',
    'Cosas que hacen ruido': 'Aspiradora, Campana, Despertador, Moto, Petardo, Sirena, Tambor',
    'Cosas con ruedas': 'Autobús, Bicicleta, Carro, Moto, Patines, Silla de oficina, Tren',
    'Cosas que brillan': 'Anillo, Diamante, Estrella, Luna, Purpurina, Sol',
    'Cosas que hay en un colegio': 'Aula, Cuaderno, Goma, Lápiz, Mochila, Pizarra, Recreo',
    'Cosas que hay en un hospital': 'Ambulancia, Camilla, Enfermera, Médico, Quirófano, Suero, Urgencias, Venda',
    'Cosas que hay en un supermercado': 'Aceite, Caja, Frutería, Leche, Ofertas, Pan, Yogures',
    'Cosas que hay en un parque': 'Árbol, Banco, Columpio, Fuente, Palomas, Tobogán',
    'Cosas que hay en una boda': 'Anillos, Baile, Flores, Invitados, Novia, Padrino, Tarta',
    'Cosas que hay en una oficina': 'Archivador, Bolígrafo, Grapadora, Impresora, Ordenador, Teléfono',
    'Cosas que hay en un hotel': 'Ascensor, Bufé, Habitación, Llave, Maletas, Piscina, Recepción',
    'Cosas que hay en una verbena': 'Churros, Farolillos, Globos, Música, Orquesta, Tómbola',
    'Cosas que hay en la calle': 'Acera, Banco, Contenedor, Farola, Paso de cebra, Quiosco, Semáforo',
    'Cosas que hay en el cielo': 'Avión, Cometa, Estrella, Luna, Nube, Pájaro, Sol',
    'Cosas de Navidad': 'Árbol, Belén, Campana, Estrella, Mazapán, Nacimiento, Polvorón, Turrón, Villancico',
    'Cosas de verano': 'Abanico, Bañador, Chiringuito, Helado, Piscina, Sandía, Vacaciones',
    'Cosas de invierno': 'Abrigo, Bufanda, Chimenea, Estufa, Guantes, Manta, Nieve',
    'El tiempo y el clima': 'Calor, Granizo, Lluvia, Niebla, Sol, Tormenta, Viento',
    'Bailes y estilos de música': 'Bolero, Copla, Flamenco, Jazz, Pasodoble, Rumba, Salsa, Tango, Vals',
    'Tiendas y comercios': 'Carnicería, Droguería, Estanco, Farmacia, Librería, Panadería, Zapatería',
    'Tareas de casa': 'Barrer, Cocinar, Fregar, Lavar, Ordenar, Planchar, Tender',
    'Cosas que se hacen con las manos': 'Aplaudir, Bordar, Coser, Dibujar, Escribir, Saludar, Tocar el piano',
    'Aficiones': 'Bailar, Cocinar, Fotografía, Jardinería, Leer, Pintar, Senderismo',
    'Sentimientos': 'Alegría, Celos, Envidia, Miedo, Nostalgia, Orgullo, Tristeza, Vergüenza',
    'Cómo es una persona': 'Amable, Buena, Cariñosa, Divertida, Generosa, Lista, Paciente, Simpática, Tímida',
    'Sitios para ir de vacaciones': 'Balneario, Camping, Hotel, Isla, Montaña, Playa',
    'Cosas de costura': 'Aguja, Botón, Cremallera, Dedal, Hilo, Lana, Tijeras'
  };

  const initial = word => word[0].normalize('NFD')[0].toUpperCase();

  const CATEGORIES = Object.entries(EXAMPLES).map(([name, words]) => ({
    name,
    letters: words.split(', ').map(example => ({ letter: initial(example), example }))
  }));

  const CHAINS = [
    'Casa', 'Mesa', 'Zapato', 'Camino', 'Luna', 'Cama', 'Sopa', 'Vaca', 'Maleta', 'Paloma', 'Pelota', 'Escuela',
    'Pañuelo', 'Barco', 'Cara', 'Toro', 'Ramo', 'Tomate', 'Nieve', 'Ventana', 'Moneda', 'Nube', 'Globo', 'Barriga',
    'Amigo', 'Semana', 'Camisa', 'Cocina', 'Chocolate', 'Bicicleta', 'Helado', 'Verano', 'Abuela', 'Boca', 'Carta',
    'Dedo', 'Escoba', 'Fruta', 'Gato', 'Cabeza', 'Lobo', 'Mano', 'Pera', 'Rosa', 'Taza'
  ];

  const RHYMES = [
    'Camión', 'Corazón', 'Canción', 'Ratón', 'Melón', 'Jamón', 'Balcón', 'Cajón', 'Botón', 'Limón', 'Jabón', 'Salón',
    'Helado', 'Pescado', 'Mercado', 'Tejado', 'Soldado', 'Comida', 'Vida', 'Salida', 'Bebida', 'Bailar', 'Cantar',
    'Hogar', 'Lugar', 'Mujer', 'Comer', 'Ayer', 'Amor', 'Calor', 'Flor', 'Motor', 'Puente', 'Gente', 'Diente',
    'Caliente', 'Cocina', 'Gallina', 'Piscina', 'Oficina', 'Primavera', 'Carretera', 'Escalera', 'Nevera', 'Enero',
    'Sombrero', 'Dinero', 'Cartero', 'Visita', 'Bonita', 'Mosquito', 'Bolsillo', 'Castillo', 'Anillo', 'Silla',
    'Tortilla', 'Rodilla', 'Cabeza', 'Cerveza', 'Precioso', 'Navidad', 'Ciudad', 'Verdad', 'Viento', 'Cuento'
  ];

  const LINKS = [
    ['Huevo', 'Tortilla'], ['Uva', 'Vino'], ['Lluvia', 'Paraguas'], ['Harina', 'Pan'], ['Semilla', 'Árbol'],
    ['Oveja', 'Jersey'], ['Leche', 'Queso'], ['Playa', 'Montaña'], ['Invierno', 'Verano'], ['Lápiz', 'Libro'],
    ['Cama', 'Café'], ['Aeropuerto', 'Hotel'], ['Boda', 'Bebé'], ['Maleta', 'Recuerdo'], ['Cocina', 'Sofá'],
    ['Luna', 'Sol'], ['Río', 'Mar'], ['Abuela', 'Nieto'], ['Perro', 'Parque'], ['Teléfono', 'Amiga'],
    ['Fuego', 'Hielo'], ['Aguja', 'Vestido'], ['Tomate', 'Gazpacho'], ['Olivo', 'Ensalada'], ['Abeja', 'Tostada'],
    ['Nube', 'Charco'], ['Escuela', 'Oficina'], ['Tren', 'Barco'], ['Zapato', 'Baile'], ['Guitarra', 'Fiesta'],
    ['Vela', 'Tarta'], ['Nevera', 'Mesa'], ['Llave', 'Casa'], ['Dinero', 'Regalo'], ['Médico', 'Farmacia'],
    ['Cine', 'Palomitas'], ['Jardín', 'Jarrón'], ['Gallina', 'Bizcocho'], ['Nieve', 'Chocolate'],
    ['Despertador', 'Almohada'], ['Balón', 'Estadio'], ['Carta', 'Buzón'], ['Madera', 'Silla'],
    ['Arena', 'Castillo'], ['Pincel', 'Museo']
  ];

  const fuseMs = (random = Math.random) => FUSE_MIN_MS + Math.floor(random() * (FUSE_MAX_MS - FUSE_MIN_MS + 1));

  return { CATEGORIES, CHAINS, RHYMES, LINKS, fuseMs };
})();

window.BombaRetos = BombaRetos;
