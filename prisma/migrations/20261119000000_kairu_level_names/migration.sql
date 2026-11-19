-- Tema Kairu: los niveles por defecto pasan a los nombres del atlas.
-- Solo se renombran los niveles que conservan el nombre original;
-- los que una comunidad ya personalizó no se tocan.
UPDATE "Level" AS l
SET "name" = v.nuevo
FROM (VALUES
  (1, 'Semilla', 'Explorador'),
  (2, 'Brote', 'Rastreador'),
  (3, 'Raíz', 'Guerrero'),
  (4, 'Tallo', 'Guardián'),
  (5, 'Hoja', 'Veterano'),
  (6, 'Fronda', 'Campeón'),
  (7, 'Espiral', 'Vencedor'),
  (8, 'Copa', 'Maestro'),
  (9, 'Bosque', 'Gran Líder')
) AS v(nivel, anterior, nuevo)
WHERE l."level" = v.nivel AND l."name" = v.anterior;
