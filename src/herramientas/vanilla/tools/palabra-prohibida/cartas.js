/** PalabraProhibida — cartas. Primero la palabra y después las tres que no se pueden decir. */
const PalabraProhibida = (() => {
  const LIST = `
Paraguas: lluvia, mojarse, abrir
Playa: arena, mar, verano
Tortilla: huevo, patata, cebolla
Nevera: frío, cocina, comida
Boda: novia, casarse, iglesia
Abuela: madre, nietos, mayor
Bicicleta: pedales, ruedas, montar
Café: taza, desayuno, negro
Despertador: sonar, mañana, reloj
Gafas: ver, ojos, cristales
Peluquería: pelo, cortar, tijeras
Zapato: pie, cordones, tacón
Maleta: viaje, ropa, avión
Dentista: muelas, boca, dolor
Paella: arroz, Valencia, marisco
Navidad: diciembre, turrón, regalos
Reyes Magos: camellos, Baltasar, enero
Piscina: nadar, agua, verano
Escoba: barrer, suelo, bruja
Espejo: mirarse, reflejo, cristal
Sandía: roja, pepitas, fruta
Cocodrilo: dientes, río, verde
Jirafa: cuello, largo, África
Elefante: trompa, gris, grande
Pingüino: hielo, blanco, Polo
Abeja: miel, picar, amarilla
Gallina: huevos, corral, plumas
Tortuga: lenta, caparazón, mar
Mariposa: alas, volar, oruga
Serpiente: veneno, reptil, larga
Fútbol: balón, portería, equipo
Tenis: raqueta, pelota, red
Ajedrez: rey, tablero, fichas
Guitarra: cuerdas, tocar, música
Piano: teclas, tocar, cola
Flamenco: bailar, Andalucía, palmas
Cine: película, palomitas, pantalla
Televisión: ver, mando, canal
Teléfono: llamar, móvil, hablar
Ordenador: pantalla, teclado, ratón
Carta: sobre, escribir, sello
Periódico: noticias, papel, leer
Biblioteca: libros, silencio, estantería
Colegio: niños, profesora, clase
Hospital: médico, enfermo, cama
Farmacia: medicinas, cruz, receta
Aeropuerto: avión, volar, viaje
Tren: vías, estación, vagón
Semáforo: rojo, verde, coche
Autobús: parada, conductor, asiento
Ascensor: subir, piso, botón
Escalera: peldaños, subir, bajar
Ventana: cristal, abrir, casa
Cama: dormir, colchón, sábanas
Sofá: sentarse, salón, cojín
Lámpara: luz, bombilla, techo
Lavadora: ropa, sucia, detergente
Plancha: arrugas, camisa, caliente
Horno: calor, asar, cocina
Sartén: freír, aceite, mango
Cuchara: sopa, comer, cubierto
Pan: harina, barra, horno
Queso: leche, oveja, ratón
Jamón: cerdo, pata, ibérico
Chocolate: dulce, cacao, tableta
Helado: frío, cucurucho, verano
Churros: chocolate, freír, porra
Croqueta: bechamel, freír, empanada
Gazpacho: tomate, frío, sopa
Vino: uva, copa, tinto
Limón: amarillo, ácido, fruta
Plátano: amarillo, mono, Canarias
Ajo: vampiro, oler, diente
Sal: mar, condimento, blanca
Tarta: cumpleaños, velas, dulce
Cumpleaños: tarta, velas, regalo
Globo: aire, inflar, fiesta
Circo: payaso, carpa, leones
Payaso: nariz, reír, circo
Bruja: escoba, magia, verruga
Pirata: barco, parche, tesoro
Castillo: rey, torre, princesa
Fantasma: sábana, miedo, muerto
Dragón: fuego, volar, monstruo
Luna: noche, cielo, astronauta
Sol: calor, día, amarillo
Arcoíris: colores, lluvia, cielo
Nieve: blanca, frío, esquiar
Volcán: lava, montaña, erupción
Desierto: arena, camello, calor
Isla: mar, rodeada, náufrago
Puente: río, cruzar, arco
Faro: luz, barco, costa
Molino: viento, Quijote, aspas
Camping: tienda, dormir, naturaleza
Cartero: cartas, repartir, buzón
Bombero: fuego, apagar, manguera
Camarero: bar, bandeja, servir
Taxi: conductor, coche, llevar
Policía: ladrón, uniforme, detener
Jardín: flores, plantas, césped
Rosa: flor, espinas, color
Cactus: pinchos, planta, desierto
Árbol: hojas, tronco, ramas
Otoño: hojas, estación, caer
Verano: calor, playa, vacaciones
Siesta: dormir, tarde, comer
Lotería: número, premio, suerte
Monedero: dinero, monedas, bolso
Anillo: dedo, boda, joya
Reloj: hora, muñeca, agujas
Bufanda: cuello, frío, lana
Pijama: dormir, noche, ropa
Botón: camisa, coser, ojal
Aguja: coser, hilo, pinchar
Abanico: aire, calor, mano
Perfume: oler, colonia, frasco
Jabón: manos, lavar, espuma
Cepillo: dientes, pelo, pasta
Toalla: secar, baño, playa
Resfriado: tos, mocos, catarro
Mosquito: picar, sangre, verano
Procesión: Semana Santa, paso, santo
`;

  const CARDS = LIST.trim().split('\n').map(line => {
    const [word, banned] = line.split(': ');
    return { word, banned: banned.split(', ') };
  });

  return { CARDS };
})();

window.PalabraProhibida = PalabraProhibida;
