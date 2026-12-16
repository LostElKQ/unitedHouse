ALTER TABLE charges ADD COLUMN apartment_area numeric(8, 2);
--> statement-breakpoint
-- У старых квитанций площадь берётся из строки расчёта, если она сохранилась.
UPDATE charges c SET apartment_area = COALESCE(
    (SELECT l.volume FROM charge_lines l
     WHERE l.charge_id = c.id AND l.calc_method = 'area'
     ORDER BY l.sort_order, l.id LIMIT 1),
    a.area
) FROM apartments a WHERE a.id = c.apartment_id;
--> statement-breakpoint
ALTER TABLE charges ALTER COLUMN apartment_area SET NOT NULL;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION forbid_charge_change_after_publish() RETURNS trigger AS $$
BEGIN
    IF EXISTS (SELECT 1 FROM billing_periods
               WHERE id IN (OLD.period_id, NEW.period_id) AND status = 'published') THEN
        IF TG_OP <> 'UPDATE'
           OR ROW(NEW.id, NEW.total, NEW.apartment_area, NEW.due_date,
                  NEW.apartment_id, NEW.period_id, NEW.created_at)
              IS DISTINCT FROM
              ROW(OLD.id, OLD.total, OLD.apartment_area, OLD.due_date,
                  OLD.apartment_id, OLD.period_id, OLD.created_at) THEN
            RAISE EXCEPTION 'Квитанции опубликованного периода изменять нельзя (кроме отметки оплаты)';
        END IF;
    END IF;
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
DROP VIEW apartment_debts;
--> statement-breakpoint
CREATE VIEW apartment_debts AS
SELECT a.id AS apartment_id,
       a.number AS apartment_number,
       SUM(c.total - c.paid_amount) AS debt,
       COUNT(c.id) AS unpaid_months
FROM apartments a
JOIN charges c ON c.apartment_id = a.id
JOIN billing_periods p ON p.id = c.period_id AND p.status = 'published'
WHERE c.total > c.paid_amount
  AND c.due_date < (now() AT TIME ZONE COALESCE(
    (SELECT timezone FROM hoa_settings WHERE id = 1), 'Europe/Moscow'
  ))::date
GROUP BY a.id, a.number;
