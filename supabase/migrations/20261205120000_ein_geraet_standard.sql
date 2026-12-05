-- Ein-Gerät-Modus als Standard
--
-- Bent und Björn spielen meistens zusammen an einem Gerät. Darum ist der Modus ab jetzt
-- für jeden Spieltag an: neue Spieltage bekommen ihn automatisch, bestehende werden
-- eingeschaltet. Der Schalter im Admin-Bereich bleibt und kann ihn pro Spieltag ausschalten.
-- Rechte ändern sich nicht: Für den anderen handeln darf weiterhin nur der Admin (Bent),
-- und auch nur, solange der Modus für diesen Spieltag an ist. Björn spielt an seinem
-- eigenen Gerät weiterhin nur für sich.

alter table public.matchdays alter column single_device set default true;

update public.matchdays set single_device = true where single_device = false;
