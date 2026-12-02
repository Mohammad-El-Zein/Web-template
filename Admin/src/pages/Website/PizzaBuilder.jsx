import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { getFoodList } from '../../services/foodService';
import { formatPrice, localizedText } from '../../i18n';
import Switch from '../../components/common/Switch';
import TranslateBar from '../../components/common/TranslateBar';
import { useWebsite } from './WebsiteContext';
import { FieldError, LangField, SiteImage, SwitchRow, WebsiteLangTabs } from './WebsiteFields';
import {
  defaultToppings, emptyTopping, MAX_TOPPING_PRICE, MAX_TOPPINGS, MAX_TOPPINGS_PER_PIZZA, TOPPING_LOOKS, TOPPING_NAME_LIMIT,
  toppingId,
} from './settingsForm';

const PizzaBuilder = () => {
  const { t } = useTranslation();
  const { draft, change, setFile, hasError, translate, translating } = useWebsite();
  const [foods, setFoods] = useState([]);
  const [foodsLoading, setFoodsLoading] = useState(true);
  const pizza = draft.pizzaBuilder;
  const toppings = pizza.toppings;
  const set = (key) => (value) => change((d) => { d.pizzaBuilder[key] = value; });

  // Gerichte für die Auswahl der Grundpizza
  useEffect(() => {
    getFoodList()
      .then((list) => setFoods([...list].sort((a, b) => localizedText(a.name, 'de').localeCompare(localizedText(b.name, 'de')))))
      .catch(() => toast.error(t('foods.loadError')))
      .finally(() => setFoodsLoading(false));
  }, [t]);

  const baseFood = foods.find((food) => food.id === pizza.baseFoodId);

  const setName = (index, lang, value) => change((d) => {
    const topping = d.pizzaBuilder.toppings[index];
    topping.name[lang] = value;
    // Kennung nur bei neuen Zutaten anpassen, gespeicherte bleiben fest
    if (lang === 'de' && topping._autoId) {
      topping.id = toppingId(value, d.pizzaBuilder.toppings.filter((other) => other !== topping).map((other) => other.id));
    }
  });

  const setTopping = (index, key, value) => change((d) => { d.pizzaBuilder.toppings[index][key] = value; });

  const moveTopping = (index, direction) => change((d) => {
    const list = d.pizzaBuilder.toppings;
    [list[index], list[index + direction]] = [list[index + direction], list[index]];
  });

  // Noch nicht hochgeladenes Foto mit entfernen
  const removeTopping = (topping) => {
    setFile(`topping:${topping._key}`, null);
    change((d) => { d.pizzaBuilder.toppings = d.pizzaBuilder.toppings.filter((tp) => tp._key !== topping._key); });
  };

  const toppingPaths =toppings.map((_, index) => ['pizzaBuilder', 'toppings', index, 'name']);

  return (
    <>
      <div className="page-header">
        <div>
          <h1>{t('website.pizza.title')}</h1>
          <p>{t('website.pizza.subtitle')}</p>
        </div>
      </div>

      <div className="form-grid">
        <section className="card-x">
          <div className="card-x-header"><h2>{t('website.pizza.settingsTitle')}</h2></div>
          <div className="card-x-body">
            <SwitchRow id="pizza-enabled" label={t('website.pizza.enabled')} hint={t('website.pizza.enabledHint')}
              checked={pizza.enabled} onChange={set('enabled')} />
            <div className="mt-3">
              <label htmlFor="pizza-max" className="form-label">{t('website.pizza.maxToppings')}</label>
              <input id="pizza-max" type="number" min="1" max={MAX_TOPPINGS_PER_PIZZA} step="1" dir="ltr"
                className={`form-control ${hasError('pizzaBuilder.maxToppings') ? 'invalid' : ''}`}
                value={pizza.maxToppings} onChange={(e) => set('maxToppings')(e.target.value)} />
              <p className="form-hint">{t('website.pizza.maxToppingsHint', { max: MAX_TOPPINGS_PER_PIZZA })}</p>
              <FieldError path="pizzaBuilder.maxToppings" />
            </div>
          </div>
        </section>

        <section className="card-x">
          <div className="card-x-header"><h2>{t('website.pizza.baseTitle')}</h2></div>
          <div className="card-x-body">
            <label htmlFor="pizza-base" className="form-label">{t('website.pizza.baseFood')}</label>
            <select id="pizza-base" className={`form-select ${hasError('pizzaBuilder.baseFoodId') ? 'invalid' : ''}`}
              value={pizza.baseFoodId} disabled={foodsLoading} onChange={(e) => set('baseFoodId')(e.target.value)}>
              <option value="">{foodsLoading ? t('website.pizza.foodsLoading') : t('website.pizza.chooseFood')}</option>
              {/* Gespeichertes Gericht, das es nicht mehr gibt */}
              {!foodsLoading && pizza.baseFoodId && !baseFood && (
                <option value={pizza.baseFoodId}>{t('website.pizza.unknownFood')}</option>
              )}
              {foods.map((food) => (
                <option key={food.id} value={food.id}>{localizedText(food.name, 'de')} · {formatPrice(food.price)}</option>
              ))}
            </select>
            <p className="form-hint">
              {t('website.pizza.baseFoodHint')}
              {baseFood && <> {t('website.pizza.basePrice', { price: formatPrice(baseFood.price) })}</>}
            </p>
            <FieldError path="pizzaBuilder.baseFoodId" />
            {pizza.enabled && !pizza.baseFoodId && (
              <p className="field-error" role="status"><i className="bi bi-exclamation-triangle"></i> {t('website.pizza.noBaseFood')}</p>
            )}
          </div>
        </section>
      </div>

      <section className="card-x mt-3">
        <div className="card-x-header">
          <h2>{t('website.pizza.toppingsTitle')}</h2>
          <span className="badge-x neutral no-dot">{toppings.length} / {MAX_TOPPINGS}</span>
        </div>
        <div className="card-x-body">
          <p className="form-hint mt-0 mb-3">{t('website.pizza.toppingsHint', { max: MAX_TOPPINGS })}</p>
          <FieldError path="pizzaBuilder.toppings" />

          {toppings.length > 0 && <WebsiteLangTabs texts={toppings.map((topping) => topping.name)} />}

          {toppings.length === 0 && <div className="empty-state"><i className="bi bi-basket"></i>{t('website.pizza.noToppings')}</div>}

          {toppings.map((topping, index) => (
            <div key={topping._key} className="list-item-x">
              <div className="list-item-x-header">
                <h3>{t('website.pizza.topping', { number: index + 1 })}
                  {localizedText(topping.name) && <span className="text-muted fw-normal"> · {localizedText(topping.name)}</span>}
                  {topping.id && <small className="text-muted fw-normal" dir="ltr"> ({topping.id})</small>}
                </h3>
                <div className="actions">
                  <Switch id={`topping-active-${topping._key}`} label={t('website.pizza.toppingActive')}
                    checked={topping.active} onChange={(value) => setTopping(index, 'active', value)} />
                  <button type="button" className="action-btn" title={t('categories.moveUp')} aria-label={t('categories.moveUp')}
                    disabled={index === 0} onClick={() => moveTopping(index, -1)}>
                    <i className="bi bi-arrow-up"></i>
                  </button>
                  <button type="button" className="action-btn" title={t('categories.moveDown')} aria-label={t('categories.moveDown')}
                    disabled={index === toppings.length - 1} onClick={() => moveTopping(index, 1)}>
                    <i className="bi bi-arrow-down"></i>
                  </button>
                  <button type="button" className="action-btn danger" title={t('website.pizza.removeTopping')}
                    aria-label={t('website.pizza.removeTopping')}
                    onClick={() => removeTopping(topping)}>
                    <i className="bi bi-trash3"></i>
                  </button>
                </div>
              </div>
              <FieldError path={`pizzaBuilder.toppings[${index}]`} />
              <FieldError path={`pizzaBuilder.toppings[${index}].id`} />

              <div className="list-item-x-grid">
                <LangField id={`topping-name-${topping._key}`} label={t('website.pizza.toppingName')}
                  path={`pizzaBuilder.toppings[${index}].name`} maxLength={TOPPING_NAME_LIMIT} texts={topping.name}
                  onChange={(lang, value) => setName(index, lang, value)} />
                <div className="row g-3">
                  <div className="col-6">
                    <label htmlFor={`topping-price-${topping._key}`} className="form-label">{t('website.pizza.toppingPrice')}</label>
                    <div className="price-input" dir="ltr">
                      <input id={`topping-price-${topping._key}`} type="number" min="0" max={MAX_TOPPING_PRICE} step="0.01" dir="ltr"
                        placeholder="0.00" value={topping.price} onChange={(e) => setTopping(index, 'price', e.target.value)}
                        className={`form-control ${hasError(`pizzaBuilder.toppings[${index}].price`) ? 'invalid' : ''}`} />
                      <span>€</span>
                    </div>
                    <FieldError path={`pizzaBuilder.toppings[${index}].price`} />
                  </div>
                  <div className="col-6">
                    <label htmlFor={`topping-look-${topping._key}`} className="form-label">{t('website.pizza.toppingLook')}</label>
                    <select id={`topping-look-${topping._key}`} value={topping.look}
                      className={`form-select ${hasError(`pizzaBuilder.toppings[${index}].look`) ? 'invalid' : ''}`}
                      onChange={(e) => setTopping(index, 'look', e.target.value)}>
                      {TOPPING_LOOKS.map((look) => <option key={look} value={look}>{t(`website.pizza.looks.${look}`)}</option>)}
                    </select>
                    <FieldError path={`pizzaBuilder.toppings[${index}].look`} />
                  </div>
                </div>
              </div>

              {/* Optionales Foto, rund wie auf der Pizza */}
              <div className="topping-photo mt-3">
                <div className="topping-photo-drop">
                  <SiteImage fileKey={`topping:${topping._key}`} path={`pizzaBuilder.toppings[${index}].imageUrl`} className="round"
                    url={topping.imageUrl} onUrlChange={(url) => setTopping(index, 'imageUrl', url)} />
                </div>
                <div>
                  <span className="form-label d-block">{t('website.pizza.toppingPhoto')}</span>
                  <p className="form-hint m-0">{t('website.pizza.toppingPhotoHint')}</p>
                </div>
              </div>
            </div>
          ))}

          <div className="d-flex align-items-center gap-3 flex-wrap mt-3">
            <button type="button" className="btn btn-soft" disabled={toppings.length >= MAX_TOPPINGS}
              onClick={() => change((d) => { d.pizzaBuilder.toppings.push(emptyTopping(d.pizzaBuilder.toppings.map((tp) => tp.id))); })}>
              <i className="bi bi-plus-lg"></i>{t('website.pizza.addTopping')}
            </button>
            {toppings.length === 0 && (
              <button type="button" className="btn btn-soft" onClick={() => change((d) => { d.pizzaBuilder.toppings = defaultToppings(); })}>
                <i className="bi bi-magic"></i>{t('website.pizza.addDefaults')}
              </button>
            )}
            {toppings.length >= MAX_TOPPINGS && <span className="form-hint m-0">{t('website.pizza.maxReached', { max: MAX_TOPPINGS })}</span>}
          </div>

          {toppings.length > 0 && (
            <TranslateBar busy={translating === 'toppings'} onTranslate={() => translate('toppings', toppingPaths)} />
          )}
        </div>
      </section>
    </>
  );
};

export default PizzaBuilder;
