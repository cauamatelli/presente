-- Rode DEPOIS das migrations. Depois rode seed_services.sql.
insert into establishments (slug,name,tagline,phone_whatsapp,instagram,deposit_cents) values
 ('vcruz','Barbearia VCRUZ','Estilo e precisão em cada detalhe.',null,null,0),                 -- PREENCHER WhatsApp/endereço no painel
 ('franciane','Centro de Beleza Franciane Andrade','Cuidado delicado para realçar sua beleza.','5519981178104',null,0),
 ('clara','Clara Cruz Makeup','Maquiagem profissional para cada momento.','5519983420949','clarabeutyy',5000); -- confira o @ do Instagram

update establishments set pix_key = null where slug = 'clara'; -- admin cadastra a chave Pix no painel

-- Horários padrão provisórios (seg–sáb 09:00–19:00). Ajuste no painel.
insert into business_hours (establishment_id, weekday, opens, closes)
select e.id, d, '09:00', '19:00' from establishments e, generate_series(1,6) d;
