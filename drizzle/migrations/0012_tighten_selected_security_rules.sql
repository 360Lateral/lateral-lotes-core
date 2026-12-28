-- 1) documentos_subidos_engagement: el UPDATE valida también la fila resultante
DROP POLICY IF EXISTS "Equipo valida docs" ON public.documentos_subidos_engagement;
CREATE POLICY "Equipo valida docs"
ON public.documentos_subidos_engagement
FOR UPDATE
TO authenticated
USING (
  (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  OR (select public.has_role((select auth.uid()), 'super_admin'::public.app_role))
  OR EXISTS (
    SELECT 1 FROM public.engagements_lote e
    WHERE e.id = documentos_subidos_engagement.engagement_id
      AND e.asesor_asignado_id = (select auth.uid())
  )
)
WITH CHECK (
  (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  OR (select public.has_role((select auth.uid()), 'super_admin'::public.app_role))
  OR EXISTS (
    SELECT 1 FROM public.engagements_lote e
    WHERE e.id = documentos_subidos_engagement.engagement_id
      AND e.asesor_asignado_id = (select auth.uid())
  )
);

-- 2) planes_analisis: lectura limitada a planes activos, planes de diagnósticos visibles para el usuario, o equipo interno
DROP POLICY IF EXISTS "Authenticated ven planes analisis" ON public.planes_analisis;
CREATE POLICY "Authenticated ven planes analisis"
ON public.planes_analisis
FOR SELECT
TO authenticated
USING (
  (select public.is_admin_or_experto((select auth.uid())))
  OR plan_id IN (SELECT p.id FROM public.planes_diagnostico p WHERE p.activo = true)
  OR plan_id IN (SELECT e.plan_id FROM public.engagements_lote e)
);

-- 3) fotos-lotes: lectura solo para usuarios con sesión y acceso al lote
DROP POLICY IF EXISTS "fotos-lotes: lectura controlada por acceso al lote" ON storage.objects;
CREATE POLICY "fotos-lotes: lectura controlada por acceso al lote"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'fotos-lotes'
  AND (
    (select public.is_admin_or_experto((select auth.uid())))
    OR EXISTS (
      SELECT 1 FROM public.lotes l
      WHERE l.id::text = (storage.foldername(objects.name))[1]
        AND (
          l.propietario_id = (select auth.uid())
          OR public.has_lot_access((select auth.uid()), l.id)
          OR l.es_publico = true
        )
    )
  )
);

-- 4) Fotos de ejemplo: solo las que usa un lote de ejemplo publicado
CREATE OR REPLACE FUNCTION public.es_foto_ejemplo_publica(_path text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT _path IS NOT NULL AND length(_path) > 0 AND (
    EXISTS (
      SELECT 1 FROM public.lotes l
      WHERE l.es_ejemplo = true AND l.es_publico = true
        AND l.foto_url IS NOT NULL
        AND right(l.foto_url, length('/fotos-lotes/' || _path)) = '/fotos-lotes/' || _path
    )
    OR EXISTS (
      SELECT 1 FROM public.fotos_lotes f
      JOIN public.lotes l ON l.id = f.lote_id
      WHERE l.es_ejemplo = true AND l.es_publico = true
        AND f.url IS NOT NULL
        AND right(f.url, length('/fotos-lotes/' || _path)) = '/fotos-lotes/' || _path
    )
  )
$$;
REVOKE EXECUTE ON FUNCTION public.es_foto_ejemplo_publica(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.es_foto_ejemplo_publica(text) TO anon, authenticated, service_role;

DROP POLICY IF EXISTS "Fotos de ejemplo visibles a todos" ON storage.objects;
CREATE POLICY "Fotos de ejemplo visibles a todos"
ON storage.objects
FOR SELECT
TO anon, authenticated
USING (
  bucket_id = 'fotos-lotes'
  AND (storage.foldername(name))[1] = 'ejemplos'
  AND public.es_foto_ejemplo_publica(name)
);