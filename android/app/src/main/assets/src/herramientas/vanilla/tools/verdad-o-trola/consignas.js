/**
 * VerdadOTrola — consignas y reparto de puntos.
 * votes es un Map de jugador a true si ha votado «Verdad».
 */
const VerdadOTrola = (() => {
  const TOPICS = [
    'Lo más raro que has comido', 'Un viaje que salió regular', 'Un trabajo que tuviste', 'Tu peor corte de pelo',
    'Una vez que te perdiste', 'Un regalo que no te gustó', 'Algo que rompiste sin querer', 'Una travesura del colegio',
    'Un encuentro con alguien famoso', 'Tu primer baile', 'Una mascota que tuviste', 'Un miedo que te da vergüenza',
    'Algo que haces a escondidas', 'Un plato que se te quemó', 'Una boda que no olvidas', 'Algo que coleccionabas',
    'Un vecino peculiar', 'Lo más caro que has perdido', 'Un premio o un sorteo que ganaste', 'Una vez que te quedaste fuera de casa',
    'Una noche sin dormir', 'Un mote que te pusieron', 'Algo que hiciste por una apuesta', 'Tu primer sueldo',
    'Una caída tonta', 'Un deporte que probaste', 'Un disfraz que llevaste', 'Una vez que te confundieron con otra persona',
    'Lo más lejos que has ido', 'Una mentirijilla de tu infancia', 'Un susto con un animal', 'Un ataque de risa en mal momento',
    'Una manía que tienes', 'Algo que no sabes hacer', 'Una habilidad que nadie espera', 'Un mensaje enviado a quien no era',
    'Un concierto al que fuiste', 'Tu peor compra', 'Algo que encontraste en la calle', 'Una comida familiar accidentada',
    'Una vez que llegaste muy tarde', 'Un profesor que recuerdas', 'Una película que te hizo llorar', 'Un hotel o una pensión para olvidar',
    'Un sueño que se repite', 'Una canción que te sabes entera', 'Algo que hacías de joven y ya no', 'Un secreto de cocina',
    'Una vez que hiciste de actor o de actriz', 'Un regalo que volviste a regalar', 'Algo que escondiste demasiado bien', 'Un día de playa que se torció',
    'Tu juguete favorito', 'Una sorpresa que te dieron', 'Una avería inoportuna', 'Un baño en un sitio raro',
    'Algo que aprendiste ya de mayor', 'La vez que más frío has pasado', 'Una cola larguísima', 'Un apuro con otro idioma',
    'Un vestido o un traje que recuerdas', 'Una visita inesperada', 'Algo que olvidaste en un viaje', 'Una fiesta de tu pueblo o de tu barrio'
  ];

  // Primero los de quienes votan y al final quien habla. Solo aparece quien suma.
  function awards({ speaker, truth, votes }) {
    const right = [...votes].filter(([, vote]) => vote === truth).map(([player]) => [player, 1]);
    const fooled = votes.size - right.length;
    return fooled ? [...right, [speaker, fooled]] : right;
  }

  return { TOPICS, awards };
})();

window.VerdadOTrola = VerdadOTrola;
