import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("Falta DATABASE_URL");
  process.exit(1);
}
const isLocal = /localhost|127\.0\.0\.1/.test(url);
const sql = postgres(url, { ssl: isLocal ? false : "require", max: 1 });

const services = [
  ["Manicuría tradicional", "Limado, cutículas y esmaltado clásico con acabado prolijo y duradero.", 45, 12000, 1],
  ["Esmaltado semipermanente", "Esmaltado en gel de larga duración sobre uña natural, con brillo por semanas.", 75, 18000, 2],
  ["Soft gel / uñas esculpidas", "Extensión y esculpido con soft gel para un resultado natural y resistente.", 120, 28000, 3],
  ["Pedicuría", "Cuidado completo de pies: limado, cutículas, exfoliación y esmaltado.", 60, 16000, 4],
  ["Pedicuría semipermanente", "Pedicuría completa con esmaltado en gel de larga duración.", 75, 20000, 5],
  ["Retiro de material", "Retiro cuidadoso de gel o semipermanente, sin dañar la uña natural.", 30, 8000, 6],
];

for (const [name, description, duration_min, price_ars, sort_order] of services) {
  await sql`
    INSERT INTO services (name, description, duration_min, price_ars, active, sort_order)
    SELECT ${name}, ${description}, ${duration_min}, ${price_ars}, true, ${sort_order}
    WHERE NOT EXISTS (SELECT 1 FROM services WHERE name = ${name})`;
}

// Disponibilidad semanal: lunes (1) a sábado (6) de 09:00 a 14:00. Domingo (0) cerrado.
for (let weekday = 1; weekday <= 6; weekday++) {
  await sql`
    INSERT INTO weekly_availability (weekday, start_time, end_time)
    SELECT ${weekday}, '09:00', '14:00'
    WHERE NOT EXISTS (
      SELECT 1 FROM weekly_availability WHERE weekday = ${weekday} AND start_time = '09:00' AND end_time = '14:00'
    )`;
}

const settings = {
  whatsapp: "+54 9 2494 365314",
  whatsapp_link: "https://wa.me/5492494365314",
  email: "giigii.morazzo@gmail.com",
  address: "Las Heras 970, Local 1, Tandil, Buenos Aires",
  hours: "Lunes a sábado de 9 a 14 hs",
  instagram: "@gm_nailstandil",
  instagram_url: "https://instagram.com/gm_nailstandil",
  min_notice_hours: 0,
  max_days_ahead: 60,
  about_text:
    "Soy Gisele Morazzo, técnica en uñas de Tandil. Me dedico a la manicuría y pedicuría con amor por los detalles: cada mano es única y merece un trabajo cuidadoso, prolijo y personalizado. Trabajo con productos de primera calidad y en un espacio pensado para que te relajes y disfrutes. Mi objetivo es que salgas del estudio sintiéndote más vos.",
  about_photo: "",
  tolerance_policy:
    "La tolerancia de espera es de 10 minutos desde la hora del turno; pasado ese tiempo, el turno podrá reprogramarse. Para cancelar o reprogramar, avisá con al menos 24 horas de anticipación.",
};
for (const [key, value] of Object.entries(settings)) {
  await sql`
    INSERT INTO site_settings (key, value)
    VALUES (${key}, ${sql.json(value)})
    ON CONFLICT (key) DO NOTHING`;
}

// Testimonios de EJEMPLO (editables/borrables desde el panel admin)
const exampleTestimonials = [
  ["María Elena", "Atención cálida y un trabajo impecable. Las uñas me duraron perfectas semanas. ¡Súper recomendable!", 5],
  ["Carla", "El estudio es hermoso y Gisele una genia total. Me hice el soft gel y quedó espectacular.", 5],
  ["Julieta", "Puntual, prolija y con un gusto exquisito para los diseños. No cambio de manicura ni loca.", 5],
];
for (const [author, text, rating] of exampleTestimonials) {
  await sql`
    INSERT INTO testimonials (author, text, rating, active)
    SELECT ${author}, ${text}, ${rating}, true
    WHERE NOT EXISTS (SELECT 1 FROM testimonials WHERE author = ${author})`;
}

await sql.end();
console.log("Seed OK");
