/**
 * QuienSoy — palabras de la app y limpieza de lo que escribe el grupo.
 * clean cuenta caracteres enteros para no partir un emoji por la mitad.
 */
const QuienSoy = (() => {
  const MAX_LENGTH = 40;
  const split = text => text.trim().split(/,\s+/);

  const WORDS = {
    Animal: split(`
Perro, Gato, Caballo, Vaca, Cerdo, Oveja, Cabra, Burro, Gallina, Gallo, Pato, Ganso, Conejo, Ratón, Ardilla,
Erizo, Zorro, Lobo, Oso, Ciervo, Jabalí, León, Tigre, Elefante, Jirafa, Cebra, Hipopótamo, Rinoceronte, Mono, Canguro,
Camello, Cocodrilo, Serpiente, Tortuga, Rana, Pingüino, Foca, Delfín, Ballena, Tiburón, Pulpo, Cangrejo, Búho, Águila, Loro,
Cigüeña, Abeja, Mariposa, Araña, Caracol, Hormiga, Murciélago`),
    Objeto: split(`
Paraguas, Gafas, Reloj, Llave, Tijeras, Peine, Espejo, Escoba, Plancha, Lavadora, Nevera, Sartén, Cuchara, Tenedor, Cafetera,
Abanico, Bolso, Maleta, Sombrero, Zapatilla, Bufanda, Botón, Aguja, Almohada, Manta, Colchón, Sofá, Lámpara, Vela, Bombilla,
Teléfono, Televisor, Radio, Mando a distancia, Libro, Lápiz, Sobre, Moneda, Billete, Bicicleta, Balón, Guitarra, Tambor, Martillo, Escalera,
Cubo, Esponja, Toalla, Cepillo de dientes, Sacacorchos, Despertador, Ventilador`),
    Oficio: split(`
Panadera, Carnicero, Pescadera, Frutero, Cocinera, Camarero, Peluquera, Costurera, Zapatero, Carpintera, Fontanero, Electricista, Albañil, Pintora, Jardinero,
Agricultora, Pastor, Pescador, Médica, Enfermero, Dentista, Farmacéutica, Veterinario, Maestra, Bibliotecario, Abogada, Jueza, Policía, Bombera, Militar,
Cartera, Taxista, Conductora de autobús, Maquinista de tren, Piloto, Azafata, Marinero, Astronauta, Periodista, Fotógrafa, Actor, Cantante, Bailarina, Torero, Payaso,
Mago, Entrenadora, Futbolista, Socorrista, Relojero, Florista, Arquitecta`)
  };

  const clean = text => Array.from(String(text).replace(/\s+/g, ' ').trim()).slice(0, MAX_LENGTH).join('').trim();

  return { WORDS, clean };
})();

window.QuienSoy = QuienSoy;
