-- Profissionais iniciais (EDITE/TROQUE no painel). Sem profissional ativo não há horários.
insert into professionals (establishment_id, name)
select id, case slug when 'vcruz' then 'Equipe VCRUZ' when 'franciane' then 'Franciane Andrade' else 'Clara Cruz' end
from establishments e where not exists (select 1 from professionals p where p.establishment_id = e.id);
