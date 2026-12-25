-- One definition of "may this driver work", used to go online, to match and in the admin dashboard.
CREATE FUNCTION driver_missing_requirements(p_driver uuid) RETURNS text[] LANGUAGE sql STABLE AS $$
  SELECT coalesce(array_agg(reason ORDER BY reason), '{}') FROM (
    SELECT 'document:' || t.code AS reason
      FROM drivers d JOIN cities c ON c.id = d.city_id
      JOIN document_types t ON t.country_code = c.country_code AND t.is_mandatory
     WHERE d.user_id = p_driver AND NOT EXISTS (
       SELECT 1 FROM driver_documents x
        WHERE x.driver_id = d.user_id AND x.type_code = t.code AND x.is_current AND x.status = 'approved'
          AND (NOT t.requires_expiry OR x.expires_on >= current_date))
    UNION ALL
    SELECT 'vehicle' WHERE NOT EXISTS (
      SELECT 1 FROM vehicles v WHERE v.driver_id = p_driver AND v.is_active AND v.status = 'approved'
         AND (v.permit_expires_on IS NULL OR v.permit_expires_on >= current_date))
  ) r
$$;
