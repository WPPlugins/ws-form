(function($) {

	'use strict';

	// Modal class
	$.WS_Form.Modal = window.WS_Form_Modal;

	// Set is_admin
	$.WS_Form.prototype.set_is_admin = function() { return true; }

	$.WS_Form.prototype.style_is_locked = function() {

		if((typeof ws_form_settings !== 'undefined') && (parseInt(ws_form_settings.style_locked, 10) === 1)) { return true; }

		if(this.styler_style && (parseInt(this.styler_style.locked, 10) === 1)) { return true; }

		return false;
	}

	// One time init for admin page
	$.WS_Form.prototype.init = function() {

		// Set globals
		this.set_globals();

		// Build form
		this.form_build();

		// Sidebar reset
		this.sidebar_reset();

		// Set CSS root variables
		this.root_css_variables_set_once();
		this.root_css_variables_set_dynamic();

		// Window resizing
		this.window_resize_init();

		// Key down events
		this.keydown_events_init();

		// Render publish button
		this.published_checksum = this.form.published_checksum;
		this.publish_render(this.form.checksum);

		// Push initial history to stack
		this.history_push({ form: this.form, history: {'date': ws_form_settings.date, 'time': ws_form_settings.time }});

		// Tooltips
		this.tooltips();

		// Variable modal
		this.variable_helper_modal();

		// Styler preview URL
		this.set_preview_url_styler();
	}

	// One time init for partials (Not edit)
	$.WS_Form.prototype.init_partial = function() {

		// Set CSS root variables
		this.root_css_variables_set_once();
		this.root_css_variables_set_dynamic();

		// Window resizing
		this.window_resize_init();
	}

	// Settings — System report actions
	$.WS_Form.prototype.system_report_init = function(obj) {

		var report_obj = $('.wsf-system-report', obj);
		if(!report_obj.length || (report_obj.attr('data-wsf-init') === '1')) { return; }

		report_obj.attr('data-wsf-init', '1');

		var text_obj = $('.wsf-system-report-text', report_obj);
		var copy_obj = $('[data-action="wsf-system-report-copy"]', report_obj);
		var download_obj = $('[data-action="wsf-system-report-download"]', report_obj);

		var get_report_text = function() {

			return text_obj.length ? text_obj.val() : '';
		};

		var copy_report_text = function(text) {

			if(!text) { return false; }

			var copy_to_obj = $('<textarea></textarea>');
			$('body').append(copy_to_obj);
			copy_to_obj.val(text).trigger('select');
			var copied = false;

			try {

				copied = document.execCommand('copy');

			} catch(e) {

				copied = false;
			}

			copy_to_obj.remove();
			return copied;
		};

		copy_obj.on('click', function(e) {

			e.preventDefault();

			var button_obj = $(this);
			if(!copy_report_text(get_report_text())) { return; }

			var label_copy = button_obj.attr('data-label-copy');
			var label_copied = button_obj.attr('data-label-copied');
			button_obj.text(label_copied);

			setTimeout(function() {

				button_obj.text(label_copy);

			}, 1800);
		});

		download_obj.on('click', function(e) {

			e.preventDefault();

			var text = get_report_text();
			if(!text) { return; }

			var blob = new Blob([text], {type: 'text/plain;charset=utf-8'});
			var url = (window.URL || window.webkitURL).createObjectURL(blob);
			var link_obj = document.createElement('a');
			link_obj.href = url;
			link_obj.download = 'ws-form-system-report.txt';
			document.body.appendChild(link_obj);
			link_obj.click();
			document.body.removeChild(link_obj);
			(window.URL || window.webkitURL).revokeObjectURL(url);
		});

		report_obj.on('click', '[data-action="wsf-system-report-plugins-toggle"]', function(e) {

			e.preventDefault();

			var button_obj = $(this);
			var plugins_obj = button_obj.closest('.wsf-system-report-plugins');
			var label_obj = $('.wsf-system-report-plugins-toggle-label', button_obj);
			var expanded = button_obj.attr('aria-expanded') === 'true';

			if(expanded) {

				plugins_obj.removeClass('is-open');
				button_obj.attr('aria-expanded', 'false');
				label_obj.text(button_obj.attr('data-label-show'));

			} else {

				plugins_obj.addClass('is-open');
				button_obj.attr('aria-expanded', 'true');
				label_obj.text(button_obj.attr('data-label-hide'));
			}
		});
	}

	// Settings — Dual-list multi-select (Available | Selected)
	$.WS_Form.prototype.settings_dual_list_init = function(obj) {

		var ws_this = this;
		var dual_list_selects = $('select[data-wsf-dual-list]', obj);
		if(!dual_list_selects.length) { return; }

		var submit_obj = $('#wsf_submit', obj);
		var pending = 0;

		// Keep Save disabled until every dual-list has populated
		if(submit_obj.length) {

			submit_obj.prop('disabled', true);
		}

		var dual_list_ready = function() {

			pending--;

			if((pending <= 0) && submit_obj.length) {

				submit_obj.prop('disabled', false);
			}
		};

		var icon_add = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"></path></svg>';
		var icon_add_all = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 17 5-5-5-5"></path><path d="m13 17 5-5-5-5"></path></svg>';
		var icon_remove = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"></path></svg>';
		var icon_remove_all = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 17-5-5 5-5"></path><path d="m11 17-5-5 5-5"></path></svg>';
		// Same paths as icon 'sort' (settings pages may not load settings_form.icons)
		var icon_drag = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M11 7h-6l3-4z"/><path d="M5 9h6l-3 4z"/></svg>';

		dual_list_selects.each(function() {

			var select_el = this;
			var select_obj = $(select_el);

			// Already enhanced
			if(select_obj.next('.wsf-dual-list').length) { return; }

			pending++;

			var select_id = select_el.id || '';
			var label_available = ws_this.language('dual_list_available', false, false);
			var label_selected = ws_this.language('dual_list_selected', false, false);
			var label_search = ws_this.language('dual_list_search', false, false);
			var label_search_selected = ws_this.language('dual_list_search_selected', false, false);
			var label_add_all = ws_this.language('dual_list_add_all', false, false);
			var label_add_selected = ws_this.language('dual_list_add_selected', false, false);
			var label_remove_selected = ws_this.language('dual_list_remove_selected', false, false);
			var label_remove_all = ws_this.language('dual_list_remove_all', false, false);
			var label_group_toggle = ws_this.language('dual_list_group_toggle', false, false);
			var label_item_toggle = ws_this.language('dual_list_item_toggle', false, false);
			var label_available_esc = ws_this.esc_html(label_available);
			var label_selected_esc = ws_this.esc_html(label_selected);
			var label_available_id = select_id ? (select_id + '_dual_list_available_label') : '';
			var label_selected_id = select_id ? (select_id + '_dual_list_selected_label') : '';
			var count_available_id = select_id ? (select_id + '_dual_list_available_count') : '';
			var count_selected_id = select_id ? (select_id + '_dual_list_selected_count') : '';

			// Source select is mirrored by the dual-list UI
			select_obj.attr({

				'aria-hidden': 'true',
				tabindex: '-1'
			});

			var dual_list_html = '';
			dual_list_html += '<div class="wsf-dual-list">';
			dual_list_html += '<div class="wsf-dual-list-body">';

			// Available
			dual_list_html += '<div class="wsf-dual-list-col wsf-dual-list-col-available">';
			dual_list_html += '<div class="wsf-dual-list-heading"><span class="wsf-dual-list-heading-label"' + (label_available_id ? ' id="' + ws_this.esc_attr(label_available_id) + '"' : '') + '>' + label_available_esc + '</span><span class="wsf-dual-list-count wsf-dual-list-count-available"' + (count_available_id ? ' id="' + ws_this.esc_attr(count_available_id) + '"' : '') + ' aria-live="polite">0</span></div>';
			dual_list_html += '<input type="search" class="wsf-field wsf-dual-list-search wsf-dual-list-search-available" placeholder="' + ws_this.esc_attr(label_search) + '" aria-label="' + ws_this.esc_attr(label_search) + '"' + (select_id ? ' id="' + ws_this.esc_attr(select_id) + '_dual_list_search"' : '') + ' />';
			dual_list_html += '<ul class="wsf-dual-list-items wsf-dual-list-available" role="listbox" aria-multiselectable="true"' + (label_available_id ? ' aria-labelledby="' + ws_this.esc_attr(label_available_id) + '"' : ' aria-label="' + ws_this.esc_attr(label_available) + '"') + (count_available_id ? ' aria-describedby="' + ws_this.esc_attr(count_available_id) + '"' : '') + ' tabindex="0"></ul>';
			dual_list_html += '</div>';

			// Transfer buttons
			dual_list_html += '<div class="wsf-dual-list-actions">';
			dual_list_html += '<button type="button" class="wsf-dual-list-action" data-action="wsf-dual-list-add-all" title="' + ws_this.esc_attr(label_add_all) + '" aria-label="' + ws_this.esc_attr(label_add_all) + '">' + icon_add_all + '</button>';
			dual_list_html += '<button type="button" class="wsf-dual-list-action" data-action="wsf-dual-list-add" title="' + ws_this.esc_attr(label_add_selected) + '" aria-label="' + ws_this.esc_attr(label_add_selected) + '">' + icon_add + '</button>';
			dual_list_html += '<button type="button" class="wsf-dual-list-action" data-action="wsf-dual-list-remove" title="' + ws_this.esc_attr(label_remove_selected) + '" aria-label="' + ws_this.esc_attr(label_remove_selected) + '">' + icon_remove + '</button>';
			dual_list_html += '<button type="button" class="wsf-dual-list-action" data-action="wsf-dual-list-remove-all" title="' + ws_this.esc_attr(label_remove_all) + '" aria-label="' + ws_this.esc_attr(label_remove_all) + '">' + icon_remove_all + '</button>';
			dual_list_html += '</div>';

			// Selected
			dual_list_html += '<div class="wsf-dual-list-col wsf-dual-list-col-selected">';
			dual_list_html += '<div class="wsf-dual-list-heading"><span class="wsf-dual-list-heading-label"' + (label_selected_id ? ' id="' + ws_this.esc_attr(label_selected_id) + '"' : '') + '>' + label_selected_esc + '</span><span class="wsf-dual-list-count wsf-dual-list-count-selected"' + (count_selected_id ? ' id="' + ws_this.esc_attr(count_selected_id) + '"' : '') + ' aria-live="polite">0</span></div>';
			dual_list_html += '<input type="search" class="wsf-field wsf-dual-list-search wsf-dual-list-search-selected" placeholder="' + ws_this.esc_attr(label_search_selected) + '" aria-label="' + ws_this.esc_attr(label_search_selected) + '"' + (select_id ? ' id="' + ws_this.esc_attr(select_id) + '_dual_list_search_selected"' : '') + ' />';
			dual_list_html += '<ul class="wsf-dual-list-items wsf-dual-list-selected" role="listbox" aria-multiselectable="true"' + (label_selected_id ? ' aria-labelledby="' + ws_this.esc_attr(label_selected_id) + '"' : ' aria-label="' + ws_this.esc_attr(label_selected) + '"') + (count_selected_id ? ' aria-describedby="' + ws_this.esc_attr(count_selected_id) + '"' : '') + ' tabindex="0"></ul>';
			dual_list_html += '</div>';

			dual_list_html += '</div>';
			dual_list_html += '</div>';

			var dual_list_obj = $(dual_list_html);
			select_obj.after(dual_list_obj);

			var available_el = dual_list_obj.find('.wsf-dual-list-available')[0];
			var selected_el = dual_list_obj.find('.wsf-dual-list-selected')[0];
			var search_available_el = dual_list_obj.find('.wsf-dual-list-search-available')[0];
			var search_selected_el = dual_list_obj.find('.wsf-dual-list-search-selected')[0];
			var count_available_el = dual_list_obj.find('.wsf-dual-list-count-available')[0];
			var count_selected_el = dual_list_obj.find('.wsf-dual-list-count-selected')[0];
			var btn_add_all = dual_list_obj.find('[data-action="wsf-dual-list-add-all"]')[0];
			var btn_add = dual_list_obj.find('[data-action="wsf-dual-list-add"]')[0];
			var btn_remove = dual_list_obj.find('[data-action="wsf-dual-list-remove"]')[0];
			var btn_remove_all = dual_list_obj.find('[data-action="wsf-dual-list-remove-all"]')[0];

			var highlighted_available = {};
			var highlighted_selected = {};
			var anchor_available = -1;
			var anchor_selected = -1;
			var options_cache = [];
			var option_by_value = {};
			var group_order = [];
			var search_timer = null;
			var visible_available_count = 0;
			var visible_selected_count = 0;
			var min_selected = parseInt(select_obj.attr('data-wsf-dual-list-min'), 10);
			if(isNaN(min_selected) || (min_selected < 0)) { min_selected = 0; }

			// Export column picker only — Selected list is flat + sortable
			var reorder = select_obj.is('[data-wsf-dual-list-reorder]');
			var selected_order = [];
			var label_drag = reorder ? ws_this.language('dual_list_drag', false, false) : '';

			if(reorder) {

				var order_attr = select_obj.attr('data-wsf-dual-list-order') || '';

				if(order_attr !== '') {

					selected_order = order_attr.split(',').map(function(value) {

						return String(value);
					}).filter(function(value) {

						return value !== '';
					});
				}

				dual_list_obj.addClass('wsf-dual-list-reorder');
			}

			var build_options_cache = function() {

				options_cache = [];
				option_by_value = {};
				group_order = [];

				var group_seen = {};
				var options = select_el.options;

				for(var i = 0; i < options.length; i++) {

					var option = options[i];
					var value = option.value;
					var text = option.text;
					var parent = option.parentNode;
					var group_label = '';
					var group_key = '';

					if(parent && (parent.tagName === 'OPTGROUP')) {

						group_label = parent.label || '';
						group_key = group_label;
					}

					if(group_key && !group_seen[group_key]) {

						group_seen[group_key] = true;
						group_order.push(group_key);
					}

					var item = {
						option: option,
						value: value,
						value_key: String(value),
						value_esc: ws_this.esc_attr(value),
						text: text,
						text_lc: text.toLowerCase(),
						text_esc: ws_this.esc_html(text),
						disabled: !!option.disabled,
						group_key: group_key,
						group_label: group_label,
						group_esc: ws_this.esc_html(group_label),
						group_attr: ws_this.esc_attr(group_key)
					};

					options_cache.push(item);
					option_by_value[item.value_key] = option;
				}
			};

			var item_accessible_name = function(item) {

				if(!item.group_label) { return item.text; }

				return item.text + ' (' + item.group_label + ')';
			};

			var row_html = function(item, highlighted) {

				var aria_label = item_accessible_name(item);

				return '<li class="wsf-dual-list-item' + (highlighted ? ' wsf-dual-list-item-selected' : '') + '" role="option" data-value="' + item.value_esc + '" data-group="' + item.group_attr + '" title="' + ws_this.esc_attr(label_item_toggle) + '" aria-label="' + ws_this.esc_attr(aria_label) + '" aria-selected="' + (highlighted ? 'true' : 'false') + '" tabindex="-1">' + item.text_esc + '</li>';
			};

			var row_html_reorder = function(item, highlighted) {

				var aria_label = item_accessible_name(item);
				var html = '<li class="wsf-dual-list-item wsf-dual-list-item-reorder' + (highlighted ? ' wsf-dual-list-item-selected' : '') + '" role="option" data-value="' + item.value_esc + '" data-group="' + item.group_attr + '" title="' + ws_this.esc_attr(label_item_toggle) + '" aria-label="' + ws_this.esc_attr(aria_label) + '" aria-selected="' + (highlighted ? 'true' : 'false') + '" tabindex="-1">';
				html += '<span class="wsf-dual-list-item-handle" title="' + ws_this.esc_attr(label_drag) + '" aria-label="' + ws_this.esc_attr(label_drag) + '">' + icon_drag + '</span>';
				html += '<span class="wsf-dual-list-item-label" aria-hidden="true">' + item.text_esc + '</span>';

				if(item.group_esc) {

					html += '<span class="wsf-dual-list-item-group" aria-hidden="true">' + item.group_esc + '</span>';
				}

				html += '</li>';

				return html;
			};

			var group_html = function(group_key, group_label_esc, group_attr, group_label) {

				var group_aria = group_label + '. ' + label_group_toggle;

				return '<li class="wsf-dual-list-group" role="button" tabindex="0" data-group="' + group_attr + '" title="' + ws_this.esc_attr(label_group_toggle) + '" aria-label="' + ws_this.esc_attr(group_aria) + '">' + group_label_esc + '</li>';
			};

			var publish_selected_order = function() {

				if(!reorder) { return; }

				select_obj.data('wsfDualListSelectedOrder', selected_order.slice());
			};

			var sync_selected_order = function() {

				if(!reorder) { return; }

				var selected_set = {};
				var i;

				for(i = 0; i < options_cache.length; i++) {

					if(options_cache[i].option.selected) {

						selected_set[options_cache[i].value_key] = true;
					}
				}

				var next_order = [];

				for(i = 0; i < selected_order.length; i++) {

					var order_key = String(selected_order[i]);

					if(selected_set[order_key]) {

						next_order.push(order_key);
						delete selected_set[order_key];
					}
				}

				for(i = 0; i < options_cache.length; i++) {

					if(selected_set[options_cache[i].value_key]) {

						next_order.push(options_cache[i].value_key);
					}
				}

				selected_order = next_order;
				publish_selected_order();
			};

			var sort_items_by_selected_order = function(items) {

				var order_index = {};

				for(var i = 0; i < selected_order.length; i++) {

					order_index[selected_order[i]] = i;
				}

				items.sort(function(a, b) {

					var a_index = (typeof order_index[a.value_key] === 'undefined') ? 999999 : order_index[a.value_key];
					var b_index = (typeof order_index[b.value_key] === 'undefined') ? 999999 : order_index[b.value_key];

					if(a_index < b_index) { return -1; }
					if(a_index > b_index) { return 1; }
					return 0;
				});
			};

			var selected_count_total = function() {

				var count = 0;

				for(var i = 0; i < options_cache.length; i++) {

					if(options_cache[i].option.selected) { count++; }
				}

				return count;
			};

			var update_buttons = function() {

				btn_add_all.disabled = (visible_available_count === 0);
				btn_add.disabled = (Object.keys(highlighted_available).length === 0);
				btn_remove.disabled = (Object.keys(highlighted_selected).length === 0);
				btn_remove_all.disabled = (visible_selected_count === 0) || ((min_selected > 0) && (selected_count_total() <= min_selected));
			};

			var sort_items_alpha = function(items) {

				items.sort(function(a, b) {

					if(a.text_lc < b.text_lc) { return -1; }
					if(a.text_lc > b.text_lc) { return 1; }
					return 0;
				});
			};

			var render_grouped_parts = function(items, highlighted) {

				var parts = [];
				var by_group = {};
				var ungrouped = [];
				var i;

				for(i = 0; i < items.length; i++) {

					var item = items[i];

					if(item.group_key) {

						if(typeof by_group[item.group_key] === 'undefined') {

							by_group[item.group_key] = [];
						}

						by_group[item.group_key].push(item);

					} else {

						ungrouped.push(item);
					}
				}

				sort_items_alpha(ungrouped);

				for(i = 0; i < ungrouped.length; i++) {

					parts.push(row_html(ungrouped[i], !!highlighted[ungrouped[i].value_key]));
				}

				for(i = 0; i < group_order.length; i++) {

					var group_key = group_order[i];
					var group_items = by_group[group_key];

					if(typeof group_items === 'undefined' || !group_items.length) { continue; }

					sort_items_alpha(group_items);
					parts.push(group_html(group_key, group_items[0].group_esc, group_items[0].group_attr, group_items[0].group_label));

					for(var g = 0; g < group_items.length; g++) {

						parts.push(row_html(group_items[g], !!highlighted[group_items[g].value_key]));
					}
				}

				return parts;
			};

			var refresh = function() {

				var search_available = (search_available_el.value || '').toLowerCase();
				var search_selected = (search_selected_el.value || '').toLowerCase();
				var available_items = [];
				var selected_items = [];
				var available_count = 0;
				var selected_count = 0;
				var next_highlighted_available = {};
				var next_highlighted_selected = {};

				visible_available_count = 0;
				visible_selected_count = 0;

				for(var i = 0; i < options_cache.length; i++) {

					var item = options_cache[i];
					var is_selected = !!item.option.selected;

					if(is_selected) {

						selected_count++;

						if(search_selected && (item.text_lc.indexOf(search_selected) === -1)) { continue; }

						if(highlighted_selected[item.value_key]) { next_highlighted_selected[item.value_key] = true; }

						selected_items.push(item);
						continue;
					}

					if(item.disabled) { continue; }

					available_count++;

					if(search_available && (item.text_lc.indexOf(search_available) === -1)) { continue; }

					if(highlighted_available[item.value_key]) { next_highlighted_available[item.value_key] = true; }

					available_items.push(item);
				}

				var available_parts = render_grouped_parts(available_items, next_highlighted_available);
				var selected_parts;

				if(reorder) {

					sync_selected_order();
					sort_items_by_selected_order(selected_items);
					selected_parts = [];

					for(var s = 0; s < selected_items.length; s++) {

						selected_parts.push(row_html_reorder(selected_items[s], !!next_highlighted_selected[selected_items[s].value_key]));
					}

				} else {

					selected_parts = render_grouped_parts(selected_items, next_highlighted_selected);
				}

				visible_available_count = available_items.length;
				visible_selected_count = selected_items.length;

				highlighted_available = next_highlighted_available;
				highlighted_selected = next_highlighted_selected;

				available_el.innerHTML = available_parts.join('');
				selected_el.innerHTML = selected_parts.join('');
				count_available_el.textContent = String(available_count);
				count_selected_el.textContent = String(selected_count);
				update_buttons();

				if(reorder && $(selected_el).hasClass('ui-sortable')) {

					$(selected_el).sortable('refresh');

					var can_sort = ((search_selected_el.value || '') === '') && (selected_items.length > 1);
					$(selected_el).sortable(can_sort ? 'enable' : 'disable');
				}
			};

			var move_values = function(values, selected) {

				if(!values.length) { return; }

				// Enforce minimum selected count when deselecting
				if(!selected && (min_selected > 0)) {

					var remaining = selected_count_total();
					var filtered = [];

					for(var v = 0; v < values.length; v++) {

						var check_option = option_by_value[String(values[v])];

						if(!check_option || !check_option.selected || check_option.disabled) { continue; }

						if(remaining <= min_selected) { break; }

						filtered.push(values[v]);
						remaining--;
					}

					values = filtered;

					if(!values.length) { return; }
				}

				for(var i = 0; i < values.length; i++) {

					var value_key = String(values[i]);
					var option = option_by_value[value_key];

					if(option && !option.disabled) {

						option.selected = selected;
					}

					delete highlighted_available[value_key];
					delete highlighted_selected[value_key];
				}

				anchor_available = -1;
				anchor_selected = -1;

				if(reorder) {

					sync_selected_order();
				}

				select_obj.trigger('change');
				refresh();
			};

			var visible_values = function(list_el) {

				var values = [];
				var items = list_el.querySelectorAll('.wsf-dual-list-item');

				for(var i = 0; i < items.length; i++) {

					values.push(items[i].getAttribute('data-value'));
				}

				return values;
			};

			var visible_group_values = function(list_el, group_key) {

				var values = [];
				var items = list_el.querySelectorAll('.wsf-dual-list-item');

				for(var i = 0; i < items.length; i++) {

					if(String(items[i].getAttribute('data-group')) === String(group_key)) {

						values.push(items[i].getAttribute('data-value'));
					}
				}

				return values;
			};

			var paint_list_highlight = function(list_el, highlighted) {

				var items = list_el.querySelectorAll('.wsf-dual-list-item');

				for(var i = 0; i < items.length; i++) {

					var item_el = items[i];
					var value_key = String(item_el.getAttribute('data-value'));
					var is_highlighted = !!highlighted[value_key];

					item_el.classList.toggle('wsf-dual-list-item-selected', is_highlighted);
					item_el.setAttribute('aria-selected', is_highlighted ? 'true' : 'false');
				}
			};

			var handle_list_click = function(list_el, highlighted, set_anchor, get_anchor, clear_other, e) {

				var item_el = e.target.closest('.wsf-dual-list-item');
				if(!item_el || !list_el.contains(item_el)) { return; }

				// Drag handle owns pointer interactions
				if(e.target.closest('.wsf-dual-list-item-handle')) { return; }

				e.preventDefault();

				var items = list_el.querySelectorAll('.wsf-dual-list-item');
				var index = Array.prototype.indexOf.call(items, item_el);
				if(index === -1) { return; }

				var value_key = String(item_el.getAttribute('data-value'));

				clear_other();

				if(e.shiftKey && (get_anchor() >= 0)) {

					var start = Math.min(get_anchor(), index);
					var end = Math.max(get_anchor(), index);

					for(var i = start; i <= end; i++) {

						highlighted[String(items[i].getAttribute('data-value'))] = true;
					}

				} else {

					// Click toggles — no Ctrl/Cmd required for multi-select
					if(highlighted[value_key]) {

						delete highlighted[value_key];

					} else {

						highlighted[value_key] = true;
					}

					set_anchor(index);
				}

				paint_list_highlight(list_el, highlighted);
				update_buttons();
			};

			$(available_el).on('mousedown', '.wsf-dual-list-item', function(e) {

				// Avoid text selection during shift-click ranges
				if(e.shiftKey) { e.preventDefault(); }
			});

			$(selected_el).on('mousedown', '.wsf-dual-list-item', function(e) {

				if(e.shiftKey) { e.preventDefault(); }
			});

			$(available_el).on('click', '.wsf-dual-list-item', function(e) {

				handle_list_click(
					available_el,
					highlighted_available,
					function(index) { anchor_available = index; },
					function() { return anchor_available; },
					function() {
						highlighted_selected = {};
						anchor_selected = -1;
						paint_list_highlight(selected_el, highlighted_selected);
					},
					e
				);
			});

			$(selected_el).on('click', '.wsf-dual-list-item', function(e) {

				handle_list_click(
					selected_el,
					highlighted_selected,
					function(index) { anchor_selected = index; },
					function() { return anchor_selected; },
					function() {
						highlighted_available = {};
						anchor_available = -1;
						paint_list_highlight(available_el, highlighted_available);
					},
					e
				);
			});

			// Click optgroup header → highlight all visible items in that group
			var highlight_group = function(list_el, highlighted, set_anchor, clear_other, group_key) {

				var values = visible_group_values(list_el, group_key);
				if(!values.length) { return; }

				clear_other();

				for(var key in highlighted) { delete highlighted[key]; }

				for(var i = 0; i < values.length; i++) {

					highlighted[String(values[i])] = true;
				}

				var items = list_el.querySelectorAll('.wsf-dual-list-item');
				var last_index = -1;

				for(var j = 0; j < items.length; j++) {

					if(String(items[j].getAttribute('data-group')) === String(group_key)) {

						last_index = j;
					}
				}

				set_anchor(last_index);
				paint_list_highlight(list_el, highlighted);
				update_buttons();
			};

			$(available_el).on('click', '.wsf-dual-list-group', function(e) {

				e.preventDefault();
				highlight_group(
					available_el,
					highlighted_available,
					function(index) { anchor_available = index; },
					function() {
						highlighted_selected = {};
						anchor_selected = -1;
						paint_list_highlight(selected_el, highlighted_selected);
					},
					$(this).attr('data-group')
				);
			});

			$(selected_el).on('click', '.wsf-dual-list-group', function(e) {

				e.preventDefault();
				highlight_group(
					selected_el,
					highlighted_selected,
					function(index) { anchor_selected = index; },
					function() {
						highlighted_available = {};
						anchor_available = -1;
						paint_list_highlight(available_el, highlighted_available);
					},
					$(this).attr('data-group')
				);
			});

			$(available_el).on('keydown', '.wsf-dual-list-group', function(e) {

				if((e.key !== 'Enter') && (e.key !== ' ')) { return; }
				e.preventDefault();
				highlight_group(
					available_el,
					highlighted_available,
					function(index) { anchor_available = index; },
					function() {
						highlighted_selected = {};
						anchor_selected = -1;
						paint_list_highlight(selected_el, highlighted_selected);
					},
					$(this).attr('data-group')
				);
			});

			$(selected_el).on('keydown', '.wsf-dual-list-group', function(e) {

				if((e.key !== 'Enter') && (e.key !== ' ')) { return; }
				e.preventDefault();
				highlight_group(
					selected_el,
					highlighted_selected,
					function(index) { anchor_selected = index; },
					function() {
						highlighted_available = {};
						anchor_available = -1;
						paint_list_highlight(available_el, highlighted_available);
					},
					$(this).attr('data-group')
				);
			});

			// Double-click optgroup header → move all visible items in that group
			$(available_el).on('dblclick', '.wsf-dual-list-group', function(e) {

				e.preventDefault();
				move_values(visible_group_values(available_el, $(this).attr('data-group')), true);
			});

			$(selected_el).on('dblclick', '.wsf-dual-list-group', function(e) {

				e.preventDefault();
				move_values(visible_group_values(selected_el, $(this).attr('data-group')), false);
			});

			$(available_el).on('dblclick', '.wsf-dual-list-item', function(e) {

				e.preventDefault();
				move_values([$(this).attr('data-value')], true);
			});

			$(selected_el).on('dblclick', '.wsf-dual-list-item', function(e) {

				if($(e.target).closest('.wsf-dual-list-item-handle').length) { return; }

				e.preventDefault();
				move_values([$(this).attr('data-value')], false);
			});

			$(btn_add_all).on('click', function(e) {

				e.preventDefault();
				move_values(visible_values(available_el), true);
			});

			$(btn_add).on('click', function(e) {

				e.preventDefault();
				move_values(Object.keys(highlighted_available), true);
			});

			$(btn_remove).on('click', function(e) {

				e.preventDefault();
				move_values(Object.keys(highlighted_selected), false);
			});

			$(btn_remove_all).on('click', function(e) {

				e.preventDefault();
				move_values(visible_values(selected_el), false);
			});

			var queue_refresh = function() {

				if(search_timer) { clearTimeout(search_timer); }

				search_timer = setTimeout(function() {

					search_timer = null;
					refresh();

				}, 100);
			};

			$(search_available_el).on('input', queue_refresh);
			$(search_selected_el).on('input', queue_refresh);

			if(reorder && (typeof $.fn.sortable === 'function')) {

				$(selected_el).sortable({

					axis: 'y',
					handle: '.wsf-dual-list-item-handle',
					items: '> .wsf-dual-list-item',
					tolerance: 'pointer',
					update: function() {

						if((search_selected_el.value || '') !== '') { return; }

						selected_order = visible_values(selected_el);
						publish_selected_order();
						select_obj.trigger('change');
					}
				});
			}

			// Build shell first, populate on next frame so the page stays responsive
			build_options_cache();

			if(reorder) {

				sync_selected_order();
			}

			var populate = function() {

				refresh();
				dual_list_ready();
			};

			if(window.requestAnimationFrame) {

				window.requestAnimationFrame(populate);

			} else {

				setTimeout(populate, 0);
			}
		});

		// No dual-lists needed enhancing (already built) — re-enable Save
		if(pending === 0) {

			dual_list_ready();
		}
	}

	// Set CSS root variables - Once
	$.WS_Form.prototype.root_css_variables_set_once = function() {

		// Set initial width
		if($('#wsf-sidebars').length) {

			var width_initial = parseInt(ws_form_settings.sidebar_width, 10);
			var width_min = parseInt(ws_form_settings.sidebar_width_min, 10);
			var width_max = parseInt(ws_form_settings.sidebar_width_max, 10);
			if(width_initial < width_min) { width_initial = width_min; }
			if(width_initial > width_max) { width_initial = width_max; }

		} else {

			width_initial = 0;
		}

		// Preferred width (may be clamped to the layout editor on narrow viewports)
		this.sidebar_width_preferred = width_initial;

		$(':root').css('--wsf-admin-sidebar-width', width_initial + 'px');
	}

	// Sidebar width available inside the layout editor (desktop)
	$.WS_Form.prototype.sidebar_width_available = function() {

		var body_width = parseFloat(
			window.getComputedStyle(document.documentElement)
				.getPropertyValue('--wsf-admin-body-width')
		);
		var admin_menu_width = parseFloat(
			window.getComputedStyle(document.documentElement)
				.getPropertyValue('--wsf-admin-menu-width')
		);

		if(isNaN(body_width) || (body_width <= 0)) { body_width = $('body').width(); }
		if(isNaN(admin_menu_width) || (admin_menu_width < 0)) { admin_menu_width = 0; }

		var available = body_width - admin_menu_width;
		return (available > 0) ? available : 0;
	}

	// Apply preferred sidebar width, clamped so the rail stays within the layout editor
	$.WS_Form.prototype.sidebar_width_apply_constrained = function() {

		if(!$('#wsf-layout-editor').length || !$('#wsf-sidebars').length) { return; }

		// Mobile full-bleed rail — width is 100%, no clamp needed
		if(!window.matchMedia('(min-width: ' + (this.mobile_min_width || '783px') + ')').matches) {

			this.sidebar_primary_nav_icons_sync();
			return;
		}

		var width_min = parseInt(ws_form_settings.sidebar_width_min, 10);
		var width_max = parseInt(ws_form_settings.sidebar_width_max, 10);
		var preferred = (typeof this.sidebar_width_preferred === 'number') ?
			this.sidebar_width_preferred :
			parseInt(ws_form_settings.sidebar_width, 10);

		if(isNaN(preferred)) { preferred = width_min; }
		if(preferred < width_min) { preferred = width_min; }
		if(preferred > width_max) { preferred = width_max; }

		var available = this.sidebar_width_available();
		var width = preferred;
		if((available > 0) && (width > available)) { width = available; }

		$(':root').css('--wsf-admin-sidebar-width', width + 'px');
		this.sidebar_primary_nav_icons_sync();
	}

	// Set CSS root variables - Dynamic
	$.WS_Form.prototype.root_css_variables_set_dynamic = function() {

		if($('#adminmenuwrap:visible').length) {

			var admin_menu_width = $('#adminmenuwrap').width();

		} else {

			var admin_menu_width = 0;
		}
		$(':root').css('--wsf-admin-menu-width', admin_menu_width + 'px');

		var body_width = $('body').width();

		// Layout editor: floor body width so the editor locks/clips below header nav min + menu
		// (not on mobile — full-width layout + full-bleed sidebar)
		if(
			$('#wsf-layout-editor').length &&
			window.matchMedia('(min-width: ' + (this.mobile_min_width || '783px') + ')').matches
		) {

			var layout_editor_min_width = parseFloat(
				window.getComputedStyle(document.documentElement)
					.getPropertyValue('--wsf-admin-layout-editor-min-width')
			);
			if(isNaN(layout_editor_min_width) || (layout_editor_min_width <= 0)) { layout_editor_min_width = 820; }

			var body_width_min = layout_editor_min_width + admin_menu_width;
			if(body_width < body_width_min) { body_width = body_width_min; }
		}

		$(':root').css('--wsf-admin-body-width', body_width + 'px');

		// Keep a wide sidebar from overlapping the WP admin menu when the viewport shrinks
		this.sidebar_width_apply_constrained();

		// Edit Form: pin sidebar top to the measured bottom of the admin header
		// (layout editor is position:fixed under the admin bar — do not use on submissions)
		if($('#wsf-layout-editor').length && $('#wsf-admin-header').length && $('#wsf-sidebars').length) {

			var sidebar_top = Math.round(document.getElementById('wsf-admin-header').getBoundingClientRect().bottom);
			document.body.style.setProperty('--wsf-admin-sidebar-top', sidebar_top + 'px');
		}
	}

	// Window - Resize - Init
	$.WS_Form.prototype.window_resize_init = function() {

		var ws_this = this;
		var window_resize_indicator_timeout = null;

		// Refresh tab underlines without sliding while the viewport/layout is changing
		var sidebar_tab_indicator_refresh_during_resize = function() {

			var $sidebars = $('#wsf-sidebars');
			$sidebars.addClass('wsf-sidebars-window-resizing');
			ws_this.sidebar_tab_indicator_refresh();

			clearTimeout(window_resize_indicator_timeout);
			window_resize_indicator_timeout = setTimeout(function() {

				$sidebars.removeClass('wsf-sidebars-window-resizing');
			}, 150);
		};

		// Window resize
		$(window).on('resize', function() {

			// Toolbox sidebar reopened if it was closed and screen goes beyond mobile cut-off
			if(	(($('#wsf-sidebars').attr('data-current') == 'toolbox') || ($('#wsf-sidebars').attr('data-current') == undefined)) &&
				$('#wsf-sidebar-toolbox').hasClass('wsf-sidebar-closed') &&
				window.matchMedia('(min-width: ' + $.WS_Form.this.mobile_min_width + ')').matches
			) {

				// Sidebar - Toolbox - Open
				$.WS_Form.this.sidebar_open('toolbox');
			}

			ws_this.root_css_variables_set_dynamic();
			sidebar_tab_indicator_refresh_during_resize();
		});

		// Body resize
		var observer = new ResizeObserver(function(entries) {

			ws_this.root_css_variables_set_dynamic();
			sidebar_tab_indicator_refresh_during_resize();
		});
		observer.observe(document.body);

		var admin_header = document.getElementById('wsf-admin-header');
		if(admin_header) {

			observer.observe(admin_header);
		}

		var screen_meta = document.getElementById('screen-meta');
		if(screen_meta) {

			observer.observe(screen_meta);
		}
	}

	// Key down events
	$.WS_Form.prototype.keydown_events_init = function() {

		// Key down events
		$(document).on('keydown', function(e) {

			var keyCode = e.keyCode || e.which;

			// Close the field type menu without leaving the sidebar
			if((keyCode === 27) && $.WS_Form.this.field_type_menu_open) {

				e.preventDefault();
				$.WS_Form.this.field_type_menu_close(true);
				return;
			}

			// Command (Mac) / Ctrl (PC)
			var ctrl = ((typeof e.metaKey !== 'undefined') ? e.metaKey : false) || ((typeof e.ctrlKey !== 'undefined') ? e.ctrlKey : false);

			if(typeof $.WS_Form.this.keydown[keyCode] === 'object') {

				var keydown = $.WS_Form.this.keydown[keyCode];

				if((keydown.ctrl_key && ctrl) || (!keydown.ctrl_key)) {

					e.preventDefault();
					keydown.function();
				}
			}
		});
	}

	// Set global variables once for performance
	$.WS_Form.prototype.set_globals = function(framework_override, admin_public) {

		// Get framework ID
		this.framework_id = (typeof framework_override !== 'undefined' ? framework_override : $.WS_Form.settings_plugin.framework);

		// Get framework settings
		this.framework = $.WS_Form.frameworks.types[this.framework_id];

		// Get current framework for tabs
		this.framework_fields = this.framework.fields[typeof admin_public !== 'undefined' ? admin_public : 'admin'];

		// Set mobile breakpoint size (matches WP admin / max-width: 782px)
		this.mobile_min_width = '783px';

	}

	// Render any interface elements that rely on the form object (Also called on a form push)
	$.WS_Form.prototype.form_render = function() {

		// Form name
		$('[data-action="wsf-form-label"]').val(this.form.label);

		// Form ID overlay beside label text
		this.form_label_id_init();

		if(!this.form_interface) {

			// Sidebars
			this.sidebars_render();

			// Render the breakpoints
			this.breakpoints();

			// Form - Label - Change
			$('[data-action="wsf-form-label"]').on('change', function(e) {

				// If change occurred as a result of someone changing the field (and not a jQuery val update)
				if(e.originalEvent) {

					// Get label
					var label = $(this).val();
					if(label == '') { label = $.WS_Form.this.get_label_default('form'); $(this).val(label);}

					// Change its value
					$.WS_Form.this.form.label = label;

					// Push the change to the API
					$.WS_Form.this.form_put();
				}

				$.WS_Form.this.form_label_id_position();
			});

			// Form - Label - Keyup
			$('[data-action="wsf-form-label"]').on('keydown input', function(e) {

				var keyCode = e.keyCode || e.which;

				if(keyCode === 13) {

					e.preventDefault();

					$(this).trigger('blur');

				} else {

					$('#wsf-sidebar-form [data-meta-key="label"]').val($(this).val());
				}

				$.WS_Form.this.form_label_id_position();
			});

			// Form - Label - Focus
			$('[data-action="wsf-form-label"]').on('focus', function(e) {

				$('[data-action="wsf-label-save"]').show();
				$.WS_Form.this.form_label_id_position();
			});

			// Form - Label - Blur
			$('[data-action="wsf-form-label"]').on('blur', function(e) {

				$('[data-action="wsf-label-save"]').hide();
				$.WS_Form.this.form_label_id_position();
			});

			// Publish
			$('[data-action="wsf-publish"]').on('click', function() { $.WS_Form.this.form_publish(); });

			// Preview
			if($.WS_Form.settings_plugin.helper_live_preview) {

				$('[data-action="wsf-preview"]').on('click', function(e) { $.WS_Form.this.form_preview(e, $(this)); });
			}

			// Diagnostics
			$('[data-action="wsf-diagnostics"]').off('click.wsf-diagnostics keydown.wsf-diagnostics').on('click.wsf-diagnostics', function(e) {

				e.preventDefault();

				$.WS_Form.this.diagnostics_open();

			}).on('keydown.wsf-diagnostics', function(e) {

				if((e.key === ' ') || (e.keyCode === 32)) {

					e.preventDefault();

					$.WS_Form.this.diagnostics_open();
				}
			});

			// Upload form
			$('[data-action="wsf-form-upload"]').on('click', function() {

				if($(this).attr('aria-disabled') === 'true') { return; }

				// Remember object (form-level import uses dedicated dropzone)
				$.WS_Form.this.upload_obj = $.WS_Form.this.form_obj;

				// Click file input
				$('#wsf-object-upload-file').val('').trigger('click');
			});

			// Download
			$('[data-action="wsf-form-download"]').on('click', function() {

				if($(this).attr('aria-disabled') === 'true') { return; }

				$.WS_Form.this.form_download();
			});

			// Undo
			$('[data-action="wsf-undo"]').on('click', function() {

				if($(this).attr('aria-disabled') === 'true') { return; }

				$.WS_Form.this.undo();
			});

			// Redo
			$('[data-action="wsf-redo"]').on('click', function() {

				if($(this).attr('aria-disabled') === 'true') { return; }

				$.WS_Form.this.redo();
			});

			// Object upload (form → dedicated dropzone; group/section → object overlay)
			$('#wsf-object-upload-file').on('change', function() {

				// Get files
				var files = $('#wsf-object-upload-file').prop("files");

				if(files.length === 0) { return; }

				var upload_obj = $.WS_Form.this.upload_obj;
				var is_form_upload = (
					!upload_obj ||
					!upload_obj.length ||
					upload_obj.is($.WS_Form.this.form_obj)
				);

				// Form import — dedicated viewport dropzone
				if(is_form_upload) {

					var dropzone_obj = $('#wsf-object-upload-dropzone');
					var form_upload_window = $('.wsf-object-upload-json-window', dropzone_obj);

					if(!form_upload_window.length) { return; }

					var position_dropzone = dropzone_obj.data('wsf-dropzone-position');
					if(typeof position_dropzone === 'function') { position_dropzone(); }

					var form_upload_reset = function() {

						$('.wsf-object-upload-intro', form_upload_window).show();
						$('.wsf-uploads', form_upload_window).empty();
						form_upload_window.hide();
					};

					$('.wsf-object-upload-intro', form_upload_window).show();
					$('.wsf-uploads', form_upload_window).empty();
					form_upload_window.show();

					$.WS_Form.this.object_upload_json(files, form_upload_window, null, function(response) {

						// Redraw form
						$.WS_Form.this.form_build();
						form_upload_reset();

					}, form_upload_reset, true);

					return;
				}

				// Group / section import — existing per-object overlay
				var object_upload_window = $('> .wsf-object-upload-json-window', upload_obj);
				$('.wsf-object-upload-intro', object_upload_window).show();
				$('.wsf-uploads', object_upload_window).empty();
				object_upload_window.show();

				$.WS_Form.this.object_upload_json(files, object_upload_window, upload_obj, function(response) {

					// Redraw form
					$.WS_Form.this.form_build();

					$('.wsf-object-upload-intro', object_upload_window).show();
					$('.wsf-uploads', object_upload_window).empty();
					object_upload_window.hide();

				}, function() {

					$('.wsf-object-upload-intro', object_upload_window).show();
					$('.wsf-uploads', object_upload_window).empty();
					object_upload_window.hide();

				}, true);
			});

			this.form_interface = true;
		}

		// Groups - Tabs - Add
		var add_group_tab = '<li class="wsf-group-add wsf-ui-cancel" role="tab"><button' + this.esc_attr_tooltip(this.language('add_group'), 'top-center') + ' tabindex="-1">' + this.svg('group') + this.svg('plus') + '</button></li>';

		$('.wsf-group-tabs').append(add_group_tab);
		$('.wsf-group-add button').on('click', function() { $.WS_Form.this.group_post($(this)); });

		// Groups - Tabs - Initialize
		this.group_tabs_init();

		// Update undo/redo update button
		this.undo_redo_update();

		// Build groups
		$('.wsf-group').each(function() {

			$.WS_Form.this.group_render($(this));
		});

		// Breakpoint buttons
		this.breakpoint_buttons();

		// Initialize draggable
		this.init_ui();

		// Form upload — viewport-fixed drop zone (canvas up to sidebar)
		this.object_upload_dropzone_init({

			object: null,
			show_confirm: true,
			layout_editor: true,
			bind_file_input: false,
			button_selector: false,
			drag_enter_el: '#wsf-layout-editor',
			reset_on_success: true,
			success_callback: function() {

				$.WS_Form.this.form_build();
			}
		});

		// Check multiple field
		this.field_check_multiple();

		// Show hidden elements
		$('.wsf-loading-hidden').show();

		// Set min-height to avoid scrolling issues
		$('.wsf-fields, .wsf-sections').on('mousedown touchstart', function() {

			var height = $(this).height();
			$(this).css('min-height', height + 'px');

		}).on('mouseup touchend', function() {

			$('.wsf-fields, .wsf-sections').css('min-height', 'auto');
		});
	}

	// API - Form - PUT
	$.WS_Form.prototype.form_put = function(full, form_build, history_suppress, preview_update, complete) {

		if(typeof full === 'undefined') { full = false; }
		if(typeof form_build === 'undefined') { form_build = true; }
		if(typeof history_suppress === 'undefined') { history_suppress = false; }

		var form = $.extend(true, {}, this.form); // Deep clone

		// If not doing a full push, we'll remove the groups key to provide a smaller cut down form
		if(!full) { delete form.groups; }

		// Render interface
		if(form_build) { $.WS_Form.this.form_build(); }

		// Suppress history?
		if(history_suppress) { form.history_suppress = 'on'; }

		// Call AJAX request
		this.api_call('form/' + this.form_id + (full ? '/full' : '') + '/put/', 'POST', {'form': form}, function(response) {

			if(typeof complete !== 'undefined') { complete(); }

			// Update preview window
			if(preview_update) {

				$.WS_Form.this.form_preview_update();
			}

			// Loader off
			$.WS_Form.this.loader_off();
		});
	}

	// Form - Publish
	$.WS_Form.prototype.form_publish = function() {


		// Loader on
		this.loader_on();

		// Save any updates
		this.object_save_changes();

		// Reset sidebar
		this.sidebar_reset();

		// Call AJAX request
		this.api_call('form/' + this.form_id + '/publish/', 'POST', false, function(response) {

			// Loader off
			$.WS_Form.this.loader_off();
		});
	}

	// Form - Preview
	$.WS_Form.prototype.form_preview = function(e, button_obj) {

		// Prevent default
		e.preventDefault();

		// Save any updates
		this.object_save_changes();

		// Open preview window
		if(
			!this.preview_window ||
			this.preview_window.closed
		) {

			this.preview_window = window.open(button_obj.attr('href'), 'wsf-preview-' + this.form_id);

			$(window).on('beforeunload', function() {

				$.WS_Form.this.preview_window.close();
				this.preview_window = undefined;
			});
		}

		// Focus
		this.preview_window.focus();
	}

	// Form - Preview - Update
	$.WS_Form.prototype.form_preview_update = function() {

		try {

			if(
				(typeof this.preview_window !== 'undefined') &&
				(typeof this.preview_window.location !== 'undefined') &&
				(typeof this.preview_window.location.reload !== 'undefined') &&
				$.WS_Form.settings_plugin.helper_live_preview
			) {

				this.preview_window.location.reload();
			}

		} catch(e) {

			this.preview_window = undefined;
		}
	}

	// Object - Uploader
	$.WS_Form.prototype.object_upload_json = function(files, upload_json_window_obj, obj, success_callback, error_callback, show_confirm) {

		if(this.style_is_locked()) { return; }

		if(typeof show_confirm === 'undefined') { show_confirm = false; }

		// Check file count
		if(files.length == 0) {

			error_callback();

			return false;
		}

		switch(obj) {

			case 'style' :

				var object = 'style';
				var object_id = 0;
				break;

			default :

				var object = (obj === null) ? 'form' : $.WS_Form.this.get_object_type(obj);
				var object_id = (obj === null) ? $.WS_Form.this.form_id : obj.attr('data-id');
		}

		var ws_this = this;

		var process = function() {

			// Hide H1
			$('.wsf-object-upload-intro', upload_json_window_obj).hide();

			// Create form data
			var data = new FormData();

			switch(object) {

				case 'style' :
					break;

				default :

					data.append('id', ws_this.form_id);
					data.append(object + '_id', object_id);
			}

			data.append('file', files[0]);
			data.append(ws_form_settings.wsf_nonce_field_name, ws_form_settings.wsf_nonce);

			// Additional data attributes
			switch(object) {

				case 'group' :

					// Get next sibling ID (0 = Last or only element in form)
					var next_sibling_id = (typeof obj.next().attr('data-id') !== 'undefined') ? obj.next().attr('data-id') : 0;
					data.append('next_sibling_id', next_sibling_id);
					break;

				case 'section' :

					// Get next sibling ID (0 = Last or only element in form)
					var next_sibling_id = (typeof obj.next().attr('data-id') !== 'undefined') ? obj.next().attr('data-id') : 0;
					data.append('next_sibling_id', next_sibling_id);

					// Group ID
					var group_id = obj.closest('.wsf-group').attr('data-id');
					data.append('group_id', group_id);
					break;
			}

			// Reset sidebar
			ws_this.sidebar_reset();

			// Create status bar for this file
			var status_bar = new ws_this.upload_status_bar(ws_this, upload_json_window_obj)

			// Populate status_bar
			status_bar.populate(files[0].name, files[0].size);

			// Build URL
			switch(object) {

				case 'style' :

					var url = ws_form_settings.url_ajax + 'style/upload/json';
					break;

				default :

					var url = ws_form_settings.url_ajax + object + '/' + object_id + '/upload/json';
			}

			var jqXHR = $.ajax({

				beforeSend: function(xhr) {

					xhr.setRequestHeader('X-WP-Nonce', ws_form_settings.x_wp_nonce);
				},

				xhr: function() {

					// Upload progress
					var xhrobj = $.ajaxSettings.xhr();
					if (xhrobj.upload) {

						xhrobj.upload.addEventListener('progress', function(e) {

							var percent = 0;
							var position = e.loaded || e.position;
							var total = e.total;
							if (e.lengthComputable) {
								percent = Math.ceil(position / total * 100);
							}

							status_bar.set_progress(percent);

						}, false);
					}

					return xhrobj;
				},

				url: url,
				type: 'POST',
				contentType: false,
				processData: false,
				cache: false,
				data: data,

				success: function(response) {

					// Upload finished — show complete, then finish
					status_bar.set_phase('done');

					if(typeof response.form !== 'undefined') {

						// If full form returned by API, load it
						if((typeof response.form_full !== 'undefined') && response.form_full) {

							// Replace this form with response form
							$.WS_Form.this.form = response.form;

							switch(object) {

								case 'form' :

									// Reset tab index
									var tab_index = $.WS_Form.this.get_object_meta_value($.WS_Form.this.form, 'tab_index', 0, true);
									if(tab_index != 0) {

										$.WS_Form.this.set_object_meta_value($.WS_Form.this.form, 'tab_index', 0);
										$.WS_Form.this.group_tab_index_save(0);
									}

									break;
							}

							// Build data cache
							$.WS_Form.this.data_cache_build();

							// Process checksum
							$.WS_Form.this.api_call_process_checksum(response);

							// Re-render breakpoints
							$.WS_Form.this.breakpoints();
						}
					}

					// Save if we are using undo function (Called after success_callback to ensure response returned is in caches)
					if(typeof response.history !== 'undefined') {

						// Push to history stack
						$.WS_Form.this.history_push(response);
					}

					// Pause on complete before success callback (reload / rebuild)
					setTimeout(function() {

						if(typeof success_callback === 'function') { success_callback(response); }
					}, 2000);
				},

				error: function(response) {

					status_bar.set_phase('error');

					// Pause on failed before error callback resets the drop zone
					setTimeout(function() {

						$.WS_Form.this.api_call_error_handler(response, url, error_callback);
					}, 2000);
				}
			});

			status_bar.set_abort(jqXHR);
		};

		var file = files[0];
		var file_name = (file && file.name) ? String(file.name) : '';

		// Stop before upload or confirm. A non-JSON file must not start an import.
		var reject_import_file = function() {

			$('.wsf-object-upload-intro', upload_json_window_obj).hide();

			var status_bar = new ws_this.upload_status_bar(ws_this, upload_json_window_obj, true, false, false);
			status_bar.populate(file_name, (file && file.size) ? file.size : 0);
			status_bar.set_phase('error');
			status_bar.status_label.html(ws_this.language('import_invalid'));

			setTimeout(function() {

				if(typeof error_callback === 'function') { error_callback(); }

			}, 2000);
		};

		var start_import = function() {

			// Confirm upload
			if((object === 'form') && show_confirm) {

				ws_this.confirm_modal(

					ws_this.language(object + '_import_confirm', false, false),
					process,
					{
						title: ws_this.language('confirm'),
						confirm_label: ws_this.language('import'),
						cancel_callback: function() {

							upload_json_window_obj.hide();
							error_callback();
						}
					}
				);

				return;
			}

			process();
		};

		if(!/\.json$/i.test(file_name)) {

			reject_import_file();
			return false;
		}

		var reader = new FileReader();

		reader.onerror = function() { reject_import_file(); };

		reader.onload = function() {

			var text = String(reader.result).replace(/^\uFEFF/, '');

			try {

				JSON.parse(text);

			} catch(e) {

				reject_import_file();
				return;
			}

			start_import();
		};

		reader.readAsText(file);
	}

	// Form - Publish
	$.WS_Form.prototype.form_download = function() {

		// Build downloader
		var downloader_html = '<form id="wsf-form-downloader" action="' + this.esc_attr(ws_form_settings.url_ajax + 'form/' + this.form_id + '/download/json') + '" method="post">';

		downloader_html += '<input type="hidden" name="form_id" value="' + this.esc_attr(this.form_id) + '" />';
		downloader_html += '<input type="hidden" name="_wpnonce" value="' + this.esc_attr(ws_form_settings.x_wp_nonce) + '" />';
		downloader_html += '<input type="hidden" name="' + this.esc_attr(ws_form_settings.wsf_nonce_field_name) + '" value="' + this.esc_attr(ws_form_settings.wsf_nonce) + '" />';

		downloader_html += '</form>';

		// Inject into body
		var downloader = $('body').append(downloader_html);

		// Submit
		$('#wsf-form-downloader').trigger('submit');

		// Remove
		$('#wsf-form-downloader').remove();
	}

	// Group init
	$.WS_Form.prototype.group_render = function(obj) {

		// Get group ID
		var group_id = obj.attr('data-id');

		// Get group data
		var this_group_data = this.group_data_cache[group_id];

		// Add settings to each group tab
		var group_tab_obj = $('.wsf-group-tab[data-id="' + this.esc_selector(group_id) + '"]');

		// Get group
		var group = this.group_data_cache[group_id];

		// Read group settings
		var group_hidden = this.get_object_meta_value(group, 'hidden', false);

		// Icon count
		var group_icon_count = 0;
		if(group_hidden) { group_icon_count++; }

		// Apply icon count class
		var group_label = $('.wsf-group-label', group_tab_obj);
		for(var group_icon_count_index = 0; group_icon_count_index < 1; group_icon_count_index++) {

			group_label.removeClass('wsf-group-icon-count-' + group_icon_count_index);
		}
		group_label.addClass('wsf-group-icon-count-' + group_icon_count);

		// Icons
		if(group_hidden) { $('.wsf-group-hidden', group_tab_obj).show(); } else { $('.wsf-group-hidden', group_tab_obj).hide(); }

		// Initialize group
		if(!obj.find('.wsf-group-header').length) {

			// Add column helper class
			if($.WS_Form.settings_plugin.helper_columns == 'on') { obj.addClass('wsf-column-helper'); }

			// Build group header
			var group_header_html = '<div class="wsf-group-header">';

			// Get settings HTML
			group_header_html += this.settings_html('group', group_id, true);

			group_header_html += '</div>';

			// Add group HTML
			obj.prepend(group_header_html);

			// Settings - Events
			this.settings_events(obj, 'group');

			// Drag sections here
			var section_blank_html = '<li class="wsf-section-blank"><div>' + this.language('blank_section') + '</div></li>';
			obj.find('.wsf-sections').prepend(section_blank_html);

			// Section interface HTML
			var section_interface_html = '<div class="wsf-section-add" data-group-id="' + this.esc_attr(group_id) + '"><button' + this.esc_attr_tooltip(this.language('add_section'), 'left') + '>' + this.svg('section') + this.svg('plus') + '</button></div>';

			// Upload
			section_interface_html += '<div class="wsf-object-upload-json-window"><div class="wsf-object-upload-json-window-content"><div class="wsf-uploads"></div></div></div>';

			// Add section interface
			obj.append(section_interface_html);
			$('.wsf-section-add[data-group-id="' + this.esc_selector(group_id) + '"] button').on('click', function() {

				$.WS_Form.this.section_post($(this));
			});

			// Initialize label
			this.label_init(group_tab_obj);

			// Build sections
			obj.find(".wsf-section").each(function() {

				$.WS_Form.this.section_render($(this), false);
			})
		}
	}

	// Group - Count
	$.WS_Form.prototype.group_tabs_count = function() {

		var tabs_obj = $('.wsf-group-tabs li.wsf-group-tab');

		var group_count = tabs_obj.length;

		if(group_count === 1) {

			tabs_obj.first().addClass('wsf-disabled');

		} else {

			tabs_obj.first().removeClass('wsf-disabled');
		}

		$('#wsf-sidebars').attr('data-group-count', group_count);
	}

	// Group - Tabs - Init
	$.WS_Form.prototype.group_tabs_init = function(index) {

		if(typeof index === 'undefined') {

			// If index not specified, use the form tab_index meta value, or use value of 0 and create meta
			var index = this.get_object_meta_value(this.form, 'tab_index', 0, true);

		} else {

			// Save tab index
			$.WS_Form.this.group_tab_index_save(index);
		}

		// Modifying jQuery tabs to disable keydown events
		$.widget('ui.tabs', $.ui.tabs, {

			options: { keyboard: true },

			_tabKeydown: function(e) {

				if(this.options.keyboard) {

					this._super('_tabKeydown');

				} else {

					return false;
				}
			}
		});

		// Destroy tabs (Ensures subsequent calls work)
		if($('#' + this.form_obj_id).hasClass('ui-tabs')) {

			$('#' + this.form_obj_id).tabs('destroy');
		}
		$('#' + this.form_obj_id).tabs({

			active: index,

			activate: function(e, ui) {

				// Loader on
				$.WS_Form.this.loader_on();

				// Save tab index
				$.WS_Form.this.group_tab_index_save(ui.newTab.index());
			}
		});

		// Count tabs
		this.group_tabs_count();
	}

	// Group - Tabs - Index save
	$.WS_Form.prototype.group_tab_index_save = function(index) {

		// Store tab index to form meta data
		this.set_object_meta_value(this.form, 'tab_index', index);

		// Push tab_index to API (Suppress history)
		this.form_put(false, false, true, false);
	}

	// API - Group - POST
	$.WS_Form.prototype.group_post = function(obj) {


		// Loader on
		this.loader_on();

		// Pre-save current tab index to form meta (it will have changed because of the add)
		var tab_obj_index = obj.index();	// Tab index of '+', this index would be replaced with new group tab
		this.set_object_meta_value(this.form, 'tab_index', tab_obj_index);

		// Call AJAX request
		$.WS_Form.this.api_call('group/', 'POST', false, function(response) {

			// Get new group ID
			var group = $.extend(true, {}, response.data);
			var group_id = group.id;

			// Get HTML for group (This also adds the group to the group cache)
			var group_html = $.WS_Form.this.get_group_html(group);

			// Add HTML to form
			$('#wsf-form .wsf-groups').append(group_html);

			var group_obj = $('.wsf-group[data-id="' + $.WS_Form.this.esc_selector(group_id) + '"]');

			// Add group to tabs
			var tab_html = $.WS_Form.this.get_tab_html(group);
			$('.wsf-group-tabs li.wsf-group-add').before(tab_html);

			// Insert new group tab HTML after tab for current object
			var new_tab_obj = $('.wsf-group-tab[data-id="' + $.WS_Form.this.esc_selector(group_id) + '"]');

			// Initialize tabs
			$.WS_Form.this.group_tabs_init(new_tab_obj.index());

			// Render group
			$.WS_Form.this.group_render(group_obj);

			// Trigger label edit
			$('input', new_tab_obj).first().trigger('dblclick');

			// Initialize UI
			$.WS_Form.this.init_ui();

			// Loader
			$.WS_Form.this.loader_off();

			// Count tabs
			$.WS_Form.this.group_tabs_count();
		});
	}

	// API - Group - PUT - SORT INDEX
	$.WS_Form.prototype.group_put_sort_index = function(obj) {

		// Get currently active tab index
		var tab_index = $('.wsf-group-tabs li.ui-tabs-active').index();

		// Store tab index to form meta data
		this.set_object_meta_value(this.form, 'tab_index', tab_index);

		// Get next sibling ID (0 = Last or only element in form)
		var next_sibling_id = (typeof obj.next().attr('data-id') !== 'undefined') ? obj.next().attr('data-id') : 0;
		if(this.next_sibling_id_old == next_sibling_id) { return false; }

		// Loader on
		this.loader_on();

		// Get group ID
		var group_id = obj.attr('data-id');

		// Build request parameters
		var params = {

			next_sibling_id: next_sibling_id
		};

		// Call AJAX request
		this.api_call('group/' + group_id + '/sort-index/', 'POST', params, function(response) {

			// Loader off
			$.WS_Form.this.loader_off();
		});
	}

	// API - Section - PUT - CLONE
	$.WS_Form.prototype.group_put_clone = function(obj) {


		// Loader on
		this.loader_on();

		// Read data attributes
		var group_id = obj.attr('data-id');

		// Get associated tab
		var obj_tab = $('.wsf-group-tab[data-id="' + this.esc_selector(group_id) + '"]');

		// Get tab index
		var tab_obj_index = obj_tab.index();

		// Pre-save current tab index to form meta (it will have changed because of the add)
		this.set_object_meta_value(this.form, 'tab_index', tab_obj_index + 1);

		// Get next sibling ID (0 = Last or only element in group)
		var next_sibling_id = (typeof obj_tab.next().attr('data-id') !== 'undefined') ? obj_tab.next().attr('data-id') : 0;

		// Build request parameters
		var params = {

			next_sibling_id: next_sibling_id
		};

		// Call AJAX request
		var call_obj = obj;
		this.api_call('group/' + group_id + '/clone/', 'POST', params, function(response) {

			// Get group ID
			var group_id_new = response.data.id;

			// Get group tab HTML
			var group_tab_html = $.WS_Form.this.get_tab_html(response.data);

			// Insert new group tab HTML after tab for current object
			var new_tab_obj = $(group_tab_html).insertAfter($('.wsf-group-tab[data-id="' + $.WS_Form.this.esc_selector(group_id) + '"]'));

			// Get group HTML (Stores it to cache)
			var group_html = $.WS_Form.this.get_group_html(response.data);

			// Insert new group HTML after obj
			$(group_html).insertAfter(call_obj);

			// Get new group object
			var new_obj = $('.wsf-group[data-id="' + $.WS_Form.this.esc_selector(group_id_new) + '"]');

			// Build group
			$.WS_Form.this.group_render(new_obj);

			// Groups - Tabs - Initialize
			$.WS_Form.this.group_tabs_init(new_tab_obj.index());

			// Update blank fields
			$.WS_Form.this.object_blank_update(new_obj);

			// Trigger label edit
			$('input', new_tab_obj).first().trigger('dblclick');

			// Initialize draggable elements to work with new section
			$.WS_Form.this.init_ui();

			// Loader off
			$.WS_Form.this.loader_off();
		});
	}

	// Section - Render
	$.WS_Form.prototype.section_render = function(obj) {

		// Get section ID
		var section_id = obj.attr('data-id');

		// Get section
		var section = this.section_data_cache[section_id];

		// Read section settings
		var section_hidden = this.get_object_meta_value(section, 'hidden_section', false);
		var section_disabled = this.get_object_meta_value(section, 'disabled_section', false);
		var section_repeatable = this.get_object_meta_value(section, 'section_repeatable', false);
		// Icon count
		var section_icon_count = 0;
		if(section_hidden) { section_icon_count++; }
		if(section_disabled) { section_icon_count++; }
		if(section_repeatable) { section_icon_count++; }
		// Apply icon count class
		var section_label = $('.wsf-section-label', obj);
		for(var section_icon_count_index = 0; section_icon_count_index < 4; section_icon_count_index++) {

			section_label.removeClass('wsf-section-icon-count-' + section_icon_count_index);
		}
		section_label.addClass('wsf-section-icon-count-' + section_icon_count);

		// Hidden
		if(section_hidden) { $('.wsf-section-hidden', obj).show(); } else { $('.wsf-section-hidden', obj).hide(); }

		// Disabled
		if(section_disabled) { $('.wsf-section-disabled', obj).show(); } else { $('.wsf-section-disabled', obj).hide(); }

		// Repeatable
		if(section_repeatable) { $('.wsf-section-repeatable', obj).show(); } else { $('.wsf-section-repeatable', obj).hide(); }


		// Add column helper class
		if($.WS_Form.settings_plugin.helper_columns == 'on') { obj.addClass('wsf-column-helper'); }

		// Settings
		if(obj.find('.wsf-settings-section').length == 0) {

			// Settings
			var section_html = this.settings_html('section', section_id, true);

			// Resize
			section_html += this.column_size_change_html();

			// Offset
			section_html += this.offset_change_html();

			// Upload
			section_html += '<div class="wsf-object-upload-json-window"><div class="wsf-object-upload-json-window-content"><div class="wsf-uploads"></div></div></div>';

			// Add section HTML
			obj.append(section_html);

			// Settings - Events
			this.settings_events(obj, 'section');

			// Drag fields here
			var field_blank_html = '<li class="wsf-field-blank"><div>' + this.language('blank_field') + '</div></li>';
			obj.find('.wsf-fields').prepend(field_blank_html);

			// Column size - Change
			this.column_size_change_init(obj);

			// Offset - Change
			this.offset_change_init(obj);

			// Initialize label
			this.label_init(obj);
		}

		// Build fields
		obj.find('li.wsf-field-wrapper[data-id]').each(function() {

			$.WS_Form.this.field_render($(this));
		})
	}

	// API - Section - POST
	$.WS_Form.prototype.section_post = function(obj) {


		// Loader on
		this.loader_on();

		// Get group ID
		var group_id = obj.closest('.wsf-group').attr('data-id');

		// Build request parameters
		var params = {

			group_id: group_id
		};

		// Call AJAX request
		$.WS_Form.this.api_call('section/', 'POST', params, function(response) {

			// Get new section ID
			var section = $.extend(true, {}, response.data);
			var section_id = section.id;

			// Get HTML for section (This also adds the section to the section cache)
			var section_html = $.WS_Form.this.get_section_html(section);

			// Add HTML to section UL
			$('.wsf-sections[data-id="' + $.WS_Form.this.esc_selector(group_id) + '"]').append(section_html);

			var section_obj = $('.wsf-section[data-id="' + $.WS_Form.this.esc_selector(section_id) + '"]');

			// Render section
			$.WS_Form.this.section_render(section_obj);

			// Focus the new label so it can be renamed. Clicking later places the caret.
			var section_label_input = $('input', section_obj).first();
			section_label_input.trigger('focus');
			if(section_label_input.length) { section_label_input[0].select(); }

			// Initialize draggable elements to work with new section
			$.WS_Form.this.init_ui();

			// Loader
			$.WS_Form.this.loader_off();
		});
	}

	// API - Templates - Section - POST
	$.WS_Form.prototype.template_section_post = function(obj) {

		// Loader on
		this.loader_on();

		// Template ID
		var template_id = obj.attr('data-id');

		// Get group ID
		var group_id = obj.closest('.wsf-group').attr('data-id');

		// Get next sibling ID (0 = Last or only element in section)
		var next_sibling_id = (typeof obj.next().attr('data-id') !== 'undefined') ? obj.next().attr('data-id') : 0;

		// Build request parameters
		var params = {

			group_id: 			group_id,
			next_sibling_id: 	next_sibling_id,
			template_id: 		template_id
		};

		// Call AJAX request
		$.WS_Form.this.api_call('section/template/', 'POST', params, function(response) {

			// If full form returned by API, load it
			if(response.form_full) {

				$.WS_Form.this.form = response.form;

				// Build data cache
				$.WS_Form.this.data_cache_build();

				// Process checksum
				$.WS_Form.this.api_call_process_checksum(response);

				// Render form
				$.WS_Form.this.form_build();
			}

			// Loader
			$.WS_Form.this.loader_off();
		});
	}

	// API - Section - PUT - SORT INDEX
	$.WS_Form.prototype.section_put_sort_index = function(obj) {

		// Get next sibling ID (0 = Last or only element in form)
		var next_sibling_id = (typeof obj.next().attr('data-id') !== 'undefined') ? obj.next().attr('data-id') : 0;

		// Get group_id section has been dragged to
		var group_id = obj.closest('.wsf-group').attr('data-id');

		// Check if it moved
		if((this.next_sibling_id_old == next_sibling_id) && (this.group_id_old == group_id)) { return false; }

		// Loader on
		this.loader_on();

		// Get section ID
		var section_id = obj.attr('data-id');

		// Build request parameters
		var params = {

			group_id:			group_id,
			next_sibling_id:	next_sibling_id
		};

		// Call AJAX request
		$.WS_Form.this.api_call('section/' + section_id + '/sort-index/', 'POST', params, function(response) {

			// Loader off
			$.WS_Form.this.loader_off();
		});
	}

	// API - Section - PUT - CLONE
	$.WS_Form.prototype.section_put_clone = function(obj) {


		// Loader on
		this.loader_on();

		// Read data attributes
		var section_id = obj.attr('data-id');

		// Get next sibling ID (0 = Last or only element in section)
		var next_sibling_id = (typeof obj.next().attr('data-id') !== 'undefined') ? obj.next().attr('data-id') : 0;

		// Build request parameters
		var params = {

			next_sibling_id: next_sibling_id
		};

		// Call AJAX request
		var call_obj = obj;
		this.api_call('section/' + section_id + '/clone/', 'POST', params, function(response) {

			// Get section ID
			var section_id = response.data.id;

			// Get section HTML (Stores it to cache)
			var section_html = $.WS_Form.this.get_section_html(response.data);

			// Insert new section HTML after obj
			$(section_html).insertAfter(call_obj);

			// Get new section object
			var new_obj = $('.wsf-section[data-id="' + $.WS_Form.this.esc_selector(section_id) + '"]');

			// Build section
			$.WS_Form.this.section_render(new_obj);

			// Focus the new label so it can be renamed. Clicking later places the caret.
			var section_label_input = $('input', new_obj).first();
			section_label_input.trigger('focus');
			if(section_label_input.length) { section_label_input[0].select(); }

			// Update blank fields
			$.WS_Form.this.object_blank_update(new_obj);

			// Initialize draggable elements to work with new section
			$.WS_Form.this.init_ui();

			// Loader off
			$.WS_Form.this.loader_off();
		});
	}

	// Build field
	$.WS_Form.prototype.field_render = function(obj, field) {

		if(typeof field === 'undefined') {

			var field_id = obj.attr('data-id');
			var field = this.field_data_cache[field_id];

		} else {

			var field_id = field.id;
		}

		// Get column class array
		var class_array = this.column_class_array(field);
		if(obj.hasClass('wsf-editing')) { class_array.push('wsf-editing'); }
		if(obj.hasClass('wsf-saving')) { class_array.push('wsf-saving'); }
		var class_string = 'wsf-field-wrapper' + (class_array.length ? ' ' + class_array.join(' ') : '');
		obj.attr('class', class_string);

		// Get field type
		var field_type = field.type;
		obj.attr('data-type', field_type);

		// Get field data
		var field_type_config = $.WS_Form.field_type_cache[field_type];

		// Variables for rendering field
		var this_field_label = field.label;

		if(typeof field_type_config !== 'undefined') {

			var field_type_config_label = field_type_config.label;
			var field_type_config_icon = field_type_config.icon;
			var field_type_config_has_label = (typeof field_type_config.mask_field_label !== 'undefined');
			var field_type_config_has_mask_preview = (typeof field_type_config.mask_preview !== 'undefined');
			var field_type_config_multiple = (typeof field_type_config.multiple !== 'undefined') ? field_type_config.multiple : true;
			var field_type_config_admin_hide_id = (typeof field_type_config.admin_hide_id !== 'undefined') ? field_type_config.admin_hide_id : false;
			var field_type_config_mask_wrappers_drop = (typeof field_type_config.mask_wrappers_drop !== 'undefined') ? field_type_config.mask_wrappers_drop : false;

		} else {

			var field_type_config_label = this.language('error_field_type_unknown');
			var field_type_config_icon = this.svg('default');
			var field_type_config_has_label = true;
			var field_type_config_has_mask_preview = false;
			var field_type_config_multiple = false;
			var field_type_config_admin_hide_id = false;
			var field_type_config_mask_wrappers_drop = false;
		}

		// Set field ID as title
		if(!field_type_config_admin_hide_id) {

			obj.attr('title', '#field(' + field_id + ')');
		}

		// Check to see if resize should be ignored
		var field_required = this.get_object_meta_value(field, 'required', false);
		var field_hidden = this.get_object_meta_value(field, 'hidden', false);
		var field_disabled = this.get_object_meta_value(field, 'disabled', false);
		var field_readonly = this.get_object_meta_value(field, 'readonly', false);
		var field_source_last_api_error = this.get_object_meta_value(field, 'data_source_last_api_error', '');

		// Determine if there are required settings and field setting errors
		var field_setting_error = this.field_setting_error(field);

		if(field_setting_error.has_required_setting) { obj.attr('data-required-setting', ''); }

		// Icons
		var field_icon_array = [];
		if(field_required) { field_icon_array.push('<span class="wsf-required" title="' + this.language('required') + '"></span>'); }
		if(field_hidden) { field_icon_array.push('<span title="' + this.language('hidden') + '">' + this.svg('hidden') + '</span>'); }
		if(field_disabled) { field_icon_array.push('<span title="' + this.language('disabled') + '">' + this.svg('disabled') + '</span>'); }
		if(field_readonly) { field_icon_array.push('<span title="' + this.language('readonly') + '">' + this.svg('readonly') + '</span>'); }
		if(field_setting_error.field_setting_error !== false) { field_icon_array.push('<span class="wsf-required-setting" title="' + this.language('required_setting') + '">' + this.svg('warning') + '</span>'); }
		if(field_source_last_api_error !== '') {

			// Show error
			if(typeof this.form_obj.attr('data-data-source-error') === 'undefined') {

				// Show error
				this.data_source_error(field, field_source_last_api_error);

				// Set attribute so this error only shows once
				this.form_obj.attr('data-data-source-error', '');
			}

			// Add icon
			field_icon_array.push('<span class="wsf-data-source-error" title="' + this.language('data_grid_data_source_error') + '">' + this.svg('warning') + '</span>');
		}
		var field_icon_count = field_icon_array.length;

		// Label
		var field_html = '<div class="wsf-field-inner">';
		field_html += '<div class="wsf-field-label' + ((field_icon_count > 0) ? ' wsf-field-icon-count-' + field_icon_count : '') + '">' + field_type_config_icon;
		field_html += field_icon_array.join('');
		field_html += '<input type="text" id="wsf-field-label-' + this.esc_attr(field_id) + '" data-wsf-value="' + this.esc_attr(this_field_label) + '" data-label="' + this.esc_attr(field_id) + '" aria-label="' + this.esc_attr(this.language('field_label')) + '" maxlength="1024" autocomplete="off" data-private="lipsum" data-lpignore="true" data-1p-ignore></div>';

		if(!field_type_config_admin_hide_id) {

			field_html += '<div class="wsf-field-type">' + this.esc_html(field_type_config_label);

			field_html += '<span class="wsf-field-id">' + this.language('id') + ': ' + this.esc_html(field_id) + '</span>';

			field_html += '</div>';
		}

		if(field_type_config_has_mask_preview) {

			// Parse field admin field_preview
			var text_editor = this.get_object_meta_value(field, 'text_editor', '', true);
			var html_editor = this.get_object_meta_value(field, 'html_editor', '', true);
			var mask_values = {'text_editor': text_editor, 'html_editor': html_editor};
			var field_preview = this.mask_parse(field_type_config.mask_preview, mask_values);

			// WPAutoP
			var wpautop = this.wpautop_parse_variable(field, field_type_config);
			if(wpautop) { field_preview = this.wpautop(field_preview); }

			// Fix any open tags
			var div = document.createElement('div');
			div.innerHTML = field_preview;
			field_preview = div.innerHTML;

			field_html += '<div class="wsf-field-preview">' + field_preview + '</div>';
		}

		field_html += '</div>';

		// reCAPTCHA override
		if((field_type == 'recaptcha') && (this.get_object_meta_value(field, 'recaptcha_recaptcha_type', 'default') == 'invisible')) { field_type_config_mask_wrappers_drop = true; }

		// hCaptcha override
		if((field_type == 'hcaptcha') && (this.get_object_meta_value(field, 'hcaptcha_type', 'default') == 'invisible')) { field_type_config_mask_wrappers_drop = true; }

		// Settings
		field_html += this.settings_html('field', field_id, field_type_config_multiple, field_type_config_mask_wrappers_drop);

		if(!field_type_config_mask_wrappers_drop) {

			// Column size icon
			field_html += this.column_size_change_html();

			// Offset icon
			field_html += this.offset_change_html();
		}

		// Inject HTML
		obj.html(field_html);

		// Settings - Events
		this.settings_events(obj, 'field');

		// Initialize label
		this.label_init(obj);

		if(!field_type_config_mask_wrappers_drop) {

			// Make column size changeable
			this.column_size_change_init(obj);

			// Make offset changeable
			this.offset_change_init(obj);
		}
	}

	// Fields settings error checking
	$.WS_Form.prototype.fields_setting_error = function() {

		$('[data-required-setting]', this.form_obj).each(function() {

			$.WS_Form.this.field_render($(this));
		})
	}

	// Field settings error check
	$.WS_Form.prototype.field_setting_error = function(field) {

		var field_setting_error = [];

		if(typeof field.meta === 'undefined') { return false; }

		if(
			(typeof $.WS_Form.meta_keys_required_setting[field.type] === 'undefined') &&
			(typeof $.WS_Form.field_type_cache[field.type] !== 'undefined')
		) {

			var field_type = $.WS_Form.field_type_cache[field.type];

			var meta_keys = this.field_type_meta_keys(field_type, 'required_setting', 'required_setting_global_meta_key');

			$.WS_Form.meta_keys_required_setting[field.type] = meta_keys;
		}

		var has_required_setting = ($.WS_Form.meta_keys_required_setting[field.type].length > 0);

		if(has_required_setting) {

			for(var meta_key_required_index in $.WS_Form.meta_keys_required_setting[field.type]) {

				if(!$.WS_Form.meta_keys_required_setting[field.type].hasOwnProperty(meta_key_required_index)) { continue; }

				var meta_key = $.WS_Form.meta_keys_required_setting[field.type][meta_key_required_index];

				// Check for blank
				if(
					(typeof field.meta[meta_key] === 'undefined') ||
					(field.meta[meta_key] == '')

				) { field_setting_error.push(meta_key); }

				// Check value if this is a select for choosing a field
				if(typeof $.WS_Form.meta_keys[meta_key] === 'undefined') { continue; }
				var meta_key_config = $.WS_Form.meta_keys[meta_key];

				if(typeof meta_key_config.type === 'undefined') { continue; }
				if(meta_key_config.type == 'select') {

					if(typeof meta_key_config.options === 'undefined') { continue; }
					if(meta_key_config.options == 'fields') {

						var field_id = field.meta[meta_key];

						if(typeof this.field_data_cache[field_id] === 'undefined') {

							field_setting_error.push(meta_key);
						}
					}

					if(meta_key_config.options == 'sections') {

						var section_id = field.meta[meta_key];

						if(typeof this.section_data_cache[section_id] === 'undefined') {

							field_setting_error.push(meta_key);
						}
					}
				}
			}
		}

		return {'has_required_setting': has_required_setting, 'field_setting_error': ((field_setting_error.length > 0) ? field_setting_error : false) };
	}

	// Blank section / field update
	$.WS_Form.prototype.object_blank_update = function(obj) {

		if(typeof obj === 'undefined') { obj = $('.wsf-group'); }

		// Sections
		$('.wsf-sections', obj).each(function() {

			var section_wrapper_count = $('.wsf-section:not(.ui-sortable-helper)', $(this)).length;
			var helper_count = $('.wsf-section.ui-sortable-helper', $(this)).length;
			var placeholder_count = $('.wsf-section-placeholder', $(this)).length;
			var blank_count = $('.wsf-section-blank:visible', $(this)).length;
			var total_count = section_wrapper_count + placeholder_count;

			// If dragging a new section, this ensure the out even fires correctly
			if($.WS_Form.this.dragged_section) {

				if((section_wrapper_count == 0) && (helper_count == 1) && (placeholder_count == 1) && (blank_count == 0)) { total_count = 0; }
			}

			var blank_section_obj = $('.wsf-section-blank', $(this));
			if(total_count == 0) {

				blank_section_obj.show();

			} else {

				blank_section_obj.hide();
			}
		});

		// Fields
		$('.wsf-fields', obj).each(function() {

			var field_wrapper_count = $('li.wsf-field-wrapper:not(.ui-sortable-helper)', $(this)).length;
			var helper_count = $('li.wsf-field-wrapper.ui-sortable-helper', $(this)).length;
			var placeholder_count = $('.wsf-field-placeholder', $(this)).length;
			var blank_count = $('.wsf-field-blank:visible', $(this)).length;
			var total_count = field_wrapper_count + placeholder_count;

			// If dragging a new field, this ensure the out even fires correctly
			if($.WS_Form.this.dragged_field) {

				if((field_wrapper_count == 0) && (helper_count == 1) && (placeholder_count == 1) && (blank_count == 0)) { total_count = 0; }
			}

			var blank_field_obj = $('.wsf-field-blank', $(this));
			if(total_count == 0) {

				blank_field_obj.show();

			} else {

				blank_field_obj.hide();
			}
		});
	}

	// API - Field - POST
	$.WS_Form.prototype.field_post = function(obj) {


		// Loader on
		this.loader_on();

		// Blur any labels that are being edited to save them
		$('li.wsf-field-wrapper[data-id] input:not([readonly])').trigger('blur');

		// Get section ID
		var section_id = obj.parent().attr('data-id');

		// Get field type
		var type = obj.attr('data-type');

		// Get field width (factor)
		var width_factor = obj.attr('data-width-factor');

		// Get next sibling ID (0 = Last or only element in section)
		var next_sibling_id = (typeof obj.next().attr('data-id') !== 'undefined') ? obj.next().attr('data-id') : 0;

		// Build request parameters
		var params = {

			section_id:			section_id,
			type:				type,
			next_sibling_id:	next_sibling_id
		};

		if(width_factor) {

			params.width_factor = width_factor;
		}

		// Call AJAX request
		var call_obj = obj;
		$.WS_Form.this.api_call('field/', 'POST', params, function(response) {

			// Set data attribute
			call_obj.attr('data-id', response.data.id);

			// Store data to field_data_cache array
			$.WS_Form.this.field_data_cache[response.data.id] = $.extend(true, {}, response.data);

			// Build field
			$.WS_Form.this.field_render(call_obj);

			// Focus the new label so it can be renamed. Clicking later places the caret.
			var field_label_input = $('input', obj).first();
			field_label_input.trigger('focus');
			if(field_label_input.length) { field_label_input[0].select(); }

			// Update blank fields
			$.WS_Form.this.object_blank_update($('.wsf-section[data-id="' + $.WS_Form.this.esc_selector(section_id) + '"]'));

			// Check multiple field
			$.WS_Form.this.field_check_multiple();

			// Loader off
			$.WS_Form.this.loader_off();
		});
	}

	// field_type_click_section_id set
	$.WS_Form.prototype.field_type_click_section_id_set = function() {

		var group_index = this.get_object_meta_value(this.form, 'tab_index', 0, true);
		if(!group_index) { group_index = 0; }

		if(typeof this.form.groups === 'undefined') { return false; }
		if(typeof this.form.groups[group_index] === 'undefined') { return false; }

		var group = this.form.groups[group_index];
		if(typeof group.sections === 'undefined') { return false; }

		var section_id = false;
		var field_date_updated_max = false;

		// Find section with newest fields
		for(var section_index in group.sections) {

			if(!group.sections.hasOwnProperty(section_index)) { continue; }

			var section = group.sections[section_index];
			if(section_id === false) { section_id = section.id; }

			if(typeof section.fields === 'undefined') { return false; }

			// If there are no fields in section, use it.
			if(section.fields.length == 0) { section_id = section.id; break; }

			for(var field_index in section.fields)  {

				if(!section.fields.hasOwnProperty(field_index)) { continue; }

				var field = section.fields[field_index];

				if(
					(field_date_updated_max === false) ||
					(field_date_updated_max < field.date_updated)
				) {

					field_date_updated_max = field.date_updated;

					section_id = section.id;
				}
			}
		}

		return section_id;
	}

	// Check for fields that can only be added to the form once
	$.WS_Form.prototype.field_check_multiple = function() {

		var field_type_disabled = [];

		// Reset
		for(var field_type_id in $.WS_Form.field_type_cache) {

			if(!$.WS_Form.field_type_cache.hasOwnProperty(field_type_id)) { continue; }

			field_type_disabled[field_type_id] = false;
		}

		// Run through each field on the page
		for(var field_id in this.field_data_cache) {

			if(!this.field_data_cache.hasOwnProperty(field_id)) { continue; }

			// Get field
			if(typeof this.field_data_cache[field_id] === 'undefined') { continue; }
			var field = this.field_data_cache[field_id];
			if(typeof field.type === 'undefined') { continue; }
			var field_type_id = field.type;

			// Get field type data
			var field_type = $.WS_Form.field_type_cache[field_type_id];

			// Check to see if multiple attribute is set
			if(typeof field_type.multiple === 'undefined') { continue; }

			var multiple = field_type.multiple;

			if(!multiple) {

				// Mark as disabled if it only be added once
				field_type_disabled[field_type_id] = true;
			}
		}

		// Set
		for(var field_type_id in $.WS_Form.field_type_cache) {

			if(!$.WS_Form.field_type_cache.hasOwnProperty(field_type_id)) { continue; }

			var toolbar_field_obj = $('#wsf-form-field-selector [data-type="' + this.esc_selector(field_type_id) + '"]');
			
			if(field_type_disabled[field_type_id]) {

				toolbar_field_obj.addClass('wsf-field-disabled');

			} else {

				toolbar_field_obj.removeClass('wsf-field-disabled');
			}
		}
	}

	// API - Field - PUT - SORT INDEX
	$.WS_Form.prototype.field_put_sort_index = function(obj) {

		// Ensure object and data-id exists
		if(!obj.length) { return; }
		if(!obj.attr('data-id')) { return; }

		// Get next sibling ID (0 = Last or only element in section)
		var next_sibling_id = (typeof obj.next().attr('data-id') !== 'undefined') ? obj.next().attr('data-id') : 0;

		// Get section_id section has been dragged to
		var section_id = obj.closest('.wsf-section').attr('data-id');

		// Check if it moved
		if((this.next_sibling_id_old == next_sibling_id) && (this.section_id_old == section_id)) { return false; }

		// Loader on
		this.loader_on();

		// Get field ID
		var field_id = obj.attr('data-id');

		// Build request parameters
		var params = {

			next_sibling_id:	next_sibling_id,
			section_id:			section_id
		};

		// Call AJAX request
		$.WS_Form.this.api_call('field/' + field_id + '/sort-index/', 'POST', params, function(response) {

			// Loader off
			$.WS_Form.this.loader_off();
		});
	}

	// API - PUT - CLONE
	$.WS_Form.prototype.field_put_clone = function(obj) {


		// Loader on
		this.loader_on();

		// Read data attributes
		var field_id = obj.attr('data-id');

		// Get next sibling ID (0 = Last or only element in section)
		var next_sibling_id = (typeof obj.next().attr('data-id') !== 'undefined') ? obj.next().attr('data-id') : 0;

		// Build request parameters
		var params = {

			next_sibling_id: next_sibling_id
		};

		// Call AJAX request
		var call_obj = obj;
		this.api_call('field/' + field_id + '/clone/', 'POST', params, function(response) {

			// Get field ID
			var field_id = response.data.id;

			// Get field HTML (Stores it to cache)
			var field_html = $.WS_Form.this.get_field_html(response.data);

			// Insert new field after obj
			$(field_html).insertAfter(call_obj);

			// Get new field object
			var new_obj = $('li.wsf-field-wrapper[data-id="' + $.WS_Form.this.esc_selector(field_id) + '"]');

			// Hide
			new_obj.hide();

			// Build field
			$.WS_Form.this.field_render(new_obj);

			// Show
			new_obj.show();

			// Focus the new label so it can be renamed. Clicking later places the caret.
			var field_label_input = $('input', new_obj).first();
			field_label_input.trigger('focus');
			if(field_label_input.length) { field_label_input[0].select(); }

			// Loader off
			$.WS_Form.this.loader_off();
		});
	}

	// Label - Init
	$.WS_Form.prototype.label_init = function(object_wrapper) {

		// Set input value (This is done to prevent autofill software from interfering with the value)
		var label_obj = $('input[data-wsf-value]', object_wrapper).first();
		if(label_obj.length) {

			var label_value = label_obj.attr('data-wsf-value');
			label_obj.val(label_value).removeAttr('data-wsf-value');
		}

		// Get label object
		var label_obj = $('input', object_wrapper).first();

		// Get ID and object type
		var object_id = object_wrapper.attr('data-id');
		var object = $.WS_Form.this.get_object_type(object_wrapper);

		switch(object) {

			case 'group' :

				// Autosize input
				this.input_auto_size(label_obj, 'wsf-group-tab-input-dummy');
				break;

			case 'section' :
			case 'field' :

				// Hug the text so the rest of the tile stays a drag handle
				this.input_auto_size(label_obj, 'wsf-canvas-label-input-dummy', 8);

				// Let the caret and text selection work inside the sortable
				label_obj.on('selectstart', function(e) {

					e.stopPropagation();
				});
				break;
		}

		// On input, save label to meta data
		label_obj.on('keydown input', function(e) {

			var object_wrapper = $(this).closest('[data-id]');
			var object_id = object_wrapper.attr('data-id');
			var object = $.WS_Form.this.get_object_type(object_wrapper);

			var keyCode = e.keyCode || e.which;

			if(keyCode === 13) {

				e.preventDefault();

				$(this).trigger('blur');

			} else {

				// Set data attribute
				var object_label = $(this).val();

				// Update
				$.WS_Form.this.label_update(object, object_id, object_label);
			}
		});

		// Blur - Save label
		label_obj.on('blur', function() {

			var object_wrapper = $(this).closest('[data-id]');
			var object_id = object_wrapper.attr('data-id');
			var object = $.WS_Form.this.get_object_type(object_wrapper);

			// Save label
			$.WS_Form.this.label_save($(this), object, object_id);

			// Group tabs go back to double-click editing
			if((object !== 'field') && (object !== 'section')) {

				$.WS_Form.this.label_dblclick_enable($(this));
			}
		});

		// Focus
		label_obj.on('focus', function() {

			var object_wrapper = $(this).closest('[data-id]');
			var object = $.WS_Form.this.get_object_type(object_wrapper);

			// Field and section labels are normal text inputs. Group tabs unlock on focus.
			if((object !== 'field') && (object !== 'section')) {

				$(this).prop('readonly', false).trigger('select');
				$(this).off('dblclick');
			}

			// Store old label
			$.WS_Form.this.label_old = $(this).val();
		});

		// Group tabs edit on double click
		if((object !== 'field') && (object !== 'section')) {

			this.label_dblclick_enable(label_obj);
		}
	}

	// Label - Double click - Enable
	$.WS_Form.prototype.label_dblclick_enable = function(label_obj) {


		// Double click / Focus - Enable editing
		label_obj.on('dblclick', function() {

			// Switch off readonly and select it
			$(this).prop('readonly', false).trigger('select');

			// Store old label
			$.WS_Form.this.label_old = $(this).val();

			// Disable double click
			$(this).off('dblclick');
		});
	}

	// Label - Update
	$.WS_Form.prototype.label_update = function(object, object_id, object_label) {

		// Store to appropriate object cache
		switch(object) {

			case 'group':

				$.WS_Form.this.group_data_cache[object_id].label = object_label;
				break;

			case 'section':

				$.WS_Form.this.section_data_cache[object_id].label = object_label;
				break;

			case 'field':

				$.WS_Form.this.field_data_cache[object_id].label = object_label;
				break;
		}

		// Update sidebar label
		var sidebar_label = $('#wsf-sidebar-' + object + '[data-id="' + this.esc_selector(object_id) + '"] [data-meta-key="label"]');
		if(sidebar_label.length) {

			// Check for blank label
			if(object_label.trim() == '') {

				object_label = this.get_label_default(object);
			}

			sidebar_label.val(object_label);
		}
	}

	// Label - Save
	$.WS_Form.prototype.label_save = function(label_obj, object, object_id) {

		// Group tabs lock again. Field and section labels stay editable.
		if((object !== 'field') && (object !== 'section')) {

			document.getSelection().removeAllRanges();
			label_obj.prop('readonly', true);
		}

		var object_label = label_obj.val();
		object_label = object_label.trim();

		// Check to see if label has changed. If it hasn't don't bother saving it.
		if(object_label == this.label_old) { return true; }

		// Check for blank label
		if(object_label == '') {

			object_label = this.get_label_default(object);
			label_obj.val(object_label).trigger('change');
		}

		// Update to ensure no AJAX requests have effected last update
		this.label_update(object, object_id, object_label);

		// Loader on
		$.WS_Form.this.loader_on();

		// Build parameters
		var params = {};

		// Form ID
		params.form_id = this.form_id;

		// Object data
		switch(object) {

			case 'group':

				params[object] = $.WS_Form.this.group_data_cache[object_id];
				break;

			case 'section':

				params[object] = $.WS_Form.this.section_data_cache[object_id];
				break;

			case 'field':

				params[object] = $.WS_Form.this.field_data_cache[object_id];
				break;
		}

		// Call AJAX request
		this.api_call(object + '/' + object_id + '/put/', 'POST', params, function(response) {

			// Loader off
			$.WS_Form.this.loader_off();
		});
	}

	// Get object type
	$.WS_Form.prototype.get_object_type = function(obj) {

		if(obj.hasClass('wsf-form')) { return('form'); }
		if(obj.hasClass('wsf-form-style')) { return('style'); }
		if(obj.hasClass('wsf-group-tab')) { return('group'); }
		if(obj.hasClass('wsf-group')) { return('group'); }
		if(obj.hasClass('wsf-section')) { return('section'); }
		if(obj.hasClass('wsf-field-wrapper')) { return('field'); }
		if(obj.hasClass('wsf-data-grid-group-tab')) { return('data-grid-group-tab'); }
		return false;
	}

	// Get default label
	$.WS_Form.prototype.get_label_default = function(object) {

		var label_default = '';

		switch(object) {

			case 'form' :

				label_default = this.language('default_label_form');
				break;

			case 'group' :

				label_default = this.language('default_label_group');
				break;

			case 'section' :

				label_default = this.language('default_label_section');
				break;

			case 'field' :

				label_default = this.language('default_label_field');
				break;
		}

		return label_default;
	}

	// Form label - Form ID overlay (init)
	$.WS_Form.prototype.form_label_id_init = function() {

		var $titlewrap = $('#titlewrap');
		var $id = $('.wsf-form-label-id', $titlewrap);

		if(!$titlewrap.length || !$id.length) { return; }

		var form_id_text = this.language('id') + ': ' + this.form_id;

		$id.text(form_id_text).attr({

			'data-action': 'wsf-clipboard',
			'data-copy-text': String(this.form_id),
			'tabindex': '0',
			'role': 'button'
		});

		// Tooltip (Click to copy)
		if($.WS_Form.settings_plugin.helper_icon_tooltip) {

			$id.attr('data-wsf-tooltip', 'bottom-center');
		}
		$id.attr('title', this.language('clipboard'));

		if(!$('.wsf-form-label-id-mirror', $titlewrap).length) {

			$titlewrap.append('<span class="wsf-form-label-id-mirror" aria-hidden="true"></span>');
		}

		if(!this.form_label_id_bound) {

			this.form_label_id_bound = true;

			$(window).on('resize', function() {

				$.WS_Form.this.form_label_id_position();
			});

			// Click / keyboard copy (ID only via data-copy-text)
			this.clipboard($titlewrap, 'id_copied');
		}

		this.form_label_id_position();

		if(document.fonts && document.fonts.ready) {

			document.fonts.ready.then(function() {

				$.WS_Form.this.form_label_id_position();
			});
		}
	}

	// Form label - Form ID overlay (position beside text)
	$.WS_Form.prototype.form_label_id_position = function() {

		var $titlewrap = $('#titlewrap');
		var $input = $('#title', $titlewrap);
		var $id = $('.wsf-form-label-id', $titlewrap);
		var $mirror = $('.wsf-form-label-id-mirror', $titlewrap);

		if(!$input.length || !$id.length || !$mirror.length) { return; }

		var input = $input[0];
		var styles = window.getComputedStyle(input);
		var text = $input.val();
		if(text === '') { text = $input.attr('placeholder') || ''; }

		$mirror.css({

			fontFamily: styles.fontFamily,
			fontSize: styles.fontSize,
			fontStyle: styles.fontStyle,
			fontWeight: styles.fontWeight,
			letterSpacing: styles.letterSpacing,
			textTransform: styles.textTransform,
			wordSpacing: styles.wordSpacing
		}).text(text);

		var padding_start = parseFloat(styles.paddingInlineStart);
		if(isNaN(padding_start)) {

			padding_start = parseFloat(styles.paddingLeft) || 0;
		}

		var padding_end = parseFloat(styles.paddingInlineEnd);
		if(isNaN(padding_end)) {

			padding_end = parseFloat(styles.paddingRight) || 72;
		}

		var gap = 12;
		var text_width = $mirror[0].offsetWidth;
		var id_width = $id.outerWidth();
		var input_width = input.clientWidth;
		var left = padding_start + text_width + gap;
		var max_left = input_width - id_width - Math.max(padding_end, 8);

		if(max_left < padding_start) {

			$id.hide();
			return;
		}

		if(left > max_left) { left = max_left; }
		if(left < padding_start) { left = padding_start; }

		// Align vertically to the input box (not titlewrap) for true optical center
		$id.css({

			'inset-inline-start': left + 'px',
			'top': input.offsetTop + 'px',
			'height': input.offsetHeight + 'px'
		}).show();
	}

	// Edit (Used for editing sections and fields)
	$.WS_Form.prototype.object_edit = function(obj, reload) {

		// Get object type
		var object = this.get_object_type(obj);

		// Read data attributes
		var object_id = obj.attr('data-id');

		// Get sidebar dom object
		var obj_sidebar_outer = $('#wsf-sidebar-' + object);

		// Check to see if object is already being edited
		if(obj.hasClass('wsf-editing')) {

			// Object specific functions
			switch(object) {

				case 'group' :

					// Remove editing class from tab
					$('.wsf-group-tab[data-id="' + this.esc_selector(object_id) + '"]').removeClass('wsf-editing');

					break;
			}

			// Remove editing class
			obj.removeClass('wsf-editing');

			// Process as save
			this.object_save(obj);

			// Sanitize sidebars
			this.sidebars_sanitize();

			// Reset sidebar
			this.sidebar_reset();

			return false;
		}

		// Save changes on any open objects
		this.object_save_changes(reload);

		// Sanitize sidebars
		this.sidebars_sanitize();

		// Add editing class to object
		obj.addClass('wsf-editing');

		// Object specific functions
		switch(object) {

			case 'group' :

				// Add editing class to tab
				$('.wsf-group-tab[data-id="' + this.esc_selector(object_id) + '"]').addClass('wsf-editing');

				// Show this group (Select tab)
				var tab_index = $('.wsf-group-tab[data-id="' + this.esc_selector(object_id) + '"] a').trigger('click');

				break;
		}

		// Get object data
		var object_data = this.get_object_data(object, object_id);

		// Get object meta data
		var object_meta = this.get_object_meta(object, object_id);

		// Create new object data that edits will be saved to
		if(!reload) {

			this.object_data_scratch = $.extend(true, {}, object_data); // Deep clone
		}

		// Destroy tabs (Ensures subsequent calls work)
		if(obj_sidebar_outer.hasClass('ui-tabs')) { obj_sidebar_outer.tabs('destroy'); }

		// Data object and ID
		obj_sidebar_outer.attr('data-object', object).attr('data-id', object_id);

		// Build sidebar
		var sidebar_html_tabs = '';
		var sidebar_html = '';
		var sidebar_html_buttons = '';
		var sidebar_inits = [];
		if(typeof object_meta.fieldsets !== 'undefined') {

			// Clear sidebar caches
			this.sidebar_cache_clear(obj_sidebar_outer);

			var buttons = [
				{'class': 'wsf-button-primary', 'action': 'wsf-sidebar-save-close', 'label': this.language('save_and_close')},
				{'class': 'wsf-button-primary', 'action': 'wsf-sidebar-save', 'label': this.language('save')},
				{'class': '', 'action': 'wsf-sidebar-cancel', 'label': this.language('cancel')},
			];

			switch(object) {

				case 'group' :
				case 'section' :
				case 'field' :

					buttons.push({'class': '', 'action': 'wsf-sidebar-clone', 'right': true, 'label': this.language('clone')});
					buttons.push({'class': 'wsf-button-danger', 'action': 'wsf-sidebar-delete', 'label': this.language('delete')});
			}

			var sidebar_return = this.sidebar_html(object, object_id, this.object_data_scratch, object_meta, false, true, true, true, buttons);
			sidebar_html_tabs = sidebar_return.html_tabs;
			sidebar_html = sidebar_return.html;
			sidebar_html_buttons = sidebar_return.html_buttons;
			sidebar_inits = sidebar_return.inits;

			// Settings: knowledge base help in the footer (right)
			if(object === 'form') {

				var form_sidebar_config = (typeof $.WS_Form.settings_form.sidebars.form !== 'undefined') ? $.WS_Form.settings_form.sidebars.form : false;
				var form_kb_url = (form_sidebar_config && (typeof form_sidebar_config.kb_url !== 'undefined')) ? form_sidebar_config.kb_url : '/knowledgebase/form-settings/';
				sidebar_html_buttons = this.sidebar_buttons_html(buttons, form_kb_url);
			}
		}

		// Initialize title for objects
		this.sidebar_title_init(object, object_id, object_meta, obj_sidebar_outer);

		// Tabs
		obj_sidebar_outer.append(sidebar_html_tabs);

		// Inner
		obj_sidebar_outer.append('<div class="wsf-sidebar-inner">' + sidebar_html + '</div>');

		var obj_sidebar_inner = $('.wsf-sidebar-inner', obj_sidebar_outer);

		// Buttons
		obj_sidebar_outer.append(sidebar_html_buttons);

		// Initialize sidebar
		this.sidebar_inits(sidebar_inits, obj_sidebar_outer, obj_sidebar_inner, this.object_data_scratch);

		// Initialize label for objects
		this.sidebar_label_init(object_meta, obj, object, obj_sidebar_outer, obj_sidebar_inner);

		// Initialize buttons for objects
		this.sidebar_buttons_init(obj, obj_sidebar_outer);

		// Initialize change events for objects
		this.sidebar_change_event_init(obj, object, obj_sidebar_inner);

		// Open sidebar
		this.sidebar_open(object);
	}

	// Sanitize sidebars
	$.WS_Form.prototype.sidebars_sanitize = function() {
 
		// Reset any existing meta_keys IDs to avoid conflicts between sidebars
		$(".wsf-sidebar:not(#wsf-sidebar-support) [data-meta-key]").removeAttr('id data-meta-key data-meta-key-type');
	}

	// Save changes to any open objects
	$.WS_Form.prototype.object_save_changes = function(reload) {

		if(typeof reload === 'undefined') { reload = false; }

		// Check if sidebar is locked
		if(this.sidebar_lock_count) { return false; }

		// Check if any sidebars need to be saved
		var sidebar_current = $('[data-action-sidebar].wsf-editing').first().attr('data-action-sidebar');

		// Save changes to actions or conditional logic
		switch(sidebar_current) {

			// Save form
			case 'form' :

				$.WS_Form.this.object_save($('#wsf-form'));

				break;

			// Save actions
			case 'action' :

				$.WS_Form.this.sidebar_action_save();

				break;

			default :

				// Remove editing class on any other objects that are currently being edited
				var obj_editing = $('.wsf-editing', $('#wsf-form'));
				if(obj_editing.length && !reload) {

					// Unfocus any focussed fields to force change event
					$('.wsf-sidebar.wsf-sidebar-open :focus').trigger('blur');

					// Process as save
					this.object_save(obj_editing);

					// Remove editing class
					obj_editing.removeClass('wsf-editing');
				}			
		}
	}

	// Edit - Button - Save
	$.WS_Form.prototype.object_button_save = function(obj, close) {

		if(typeof close === 'undefined') { close = false; }

		// Save object
		this.object_save(obj);

		// Get object type
		var object = this.get_object_type(obj);

		// Get ID of field
		var object_id = obj.attr('data-id');

		// Reset sidebar
		if(close) {

			// Cancel object
			this.object_cancel(obj);

			// Reset sidebar
			this.sidebar_reset();
		}
	}

	// Edit - Button - Cancel
	$.WS_Form.prototype.object_button_cancel = function(obj) {

		// Cancel object
		this.object_cancel(obj);

		// Reset sidebar
		this.sidebar_reset();
	}

	// Edit - Button - Clone
	$.WS_Form.prototype.object_button_clone = function(obj) {


		// Cancel object
//		this.object_cancel(obj);

		// Reset sidebar
//		this.sidebar_reset();

		// Get object type
		var object = this.get_object_type(obj);

		switch(object) {

			case 'group' :

				wsf_group_clone(this, obj);
				break;

			case 'section' :

				wsf_section_clone(this, obj);
				break;

			case 'field' :

				wsf_field_clone(this, obj);
				break;
		}
	}

	// Edit - Button - Delete
	$.WS_Form.prototype.object_button_delete = function(obj) {


		// Cancel object
		this.object_cancel(obj);

		// Reset sidebar
		this.sidebar_reset();

		// Get object type
		var object = this.get_object_type(obj);

		switch(object) {

			case 'group' :

				wsf_group_delete(this, obj);
				break;

			case 'section' :

				wsf_section_delete(this, obj);
				break;

			case 'field' :

				wsf_field_delete(this, obj);
				break;
		}
	}

	// Save notification
	$.WS_Form.prototype.saving_notification = function(obj) {

		var ws_this = this;

		$('#wsf-sidebars .wsf-sidebar').addClass('wsf-saving');
	
		var obj_group = false;
		if(obj) {

			obj.addClass('wsf-saving');

			// Get object type
			var object = this.get_object_type(obj);

			// Read data attributes
			var object_id = obj.attr('data-id');

			// Object specific functions
			switch(object) {

				case 'group' :

					// Add editing class to tab
					obj_group = $('.wsf-group-tab[data-id="' + this.esc_selector(object_id) + '"]');

					break;
			}
		}
		if(obj_group) { obj_group.addClass('wsf-saving'); }

		setTimeout(function() {

			$('#wsf-sidebars .wsf-sidebar').removeClass('wsf-saving');
			if(obj) { obj.removeClass('wsf-saving'); }
			if(obj_group) { obj_group.removeClass('wsf-saving'); }

		}, 500);
	}	

	// Object - Save
	$.WS_Form.prototype.object_save = function(obj, save, success_callback) {

		if(typeof save === 'undefined') { save = true; }

		// Get object type
		var object = this.get_object_type(obj);

		// Read object ID
		var object_id = obj.attr('data-id');

		// Get sidebar dom object
		var obj_sidebar_outer = $('#wsf-sidebar-' + object);
		var obj_sidebar_inner = $('.wsf-sidebar-inner', obj_sidebar_outer);

		if(save) {

			// Save old object state to determine if we'll save it later
			switch(object) {

				case 'form' :

					var object_old = JSON.stringify(this.form);
					break;

				case 'group' :

					var object_old = JSON.stringify(this.group_data_cache[object_id]);
					break;

				case 'section' :

					var object_old = JSON.stringify(this.section_data_cache[object_id]);
					break;

				case 'field' :

					var object_old = JSON.stringify(this.field_data_cache[object_id]);
					break;
			}
		}

		// Run through each of the field meta and set it
		for(var key in this.object_meta_cache) {

			if(!this.object_meta_cache.hasOwnProperty(key)) { continue; }

			// Get meta_key
			var meta_key = this.object_meta_cache[key].meta_key;

			// Update object data
			var meta_value = this.object_data_update_by_meta_key(object, this.object_data_scratch, meta_key);

			// Data source
			if(
				(meta_key === 'data_source_id') &&
				meta_value
			) {
				// Reset data grid
				var meta_key = $('[data-meta-key="data_source_id"]', obj_sidebar_inner).closest('.wsf-data-grid').attr('data-meta-key');
				$.WS_Form.this.data_grid_clear_rows(meta_key);
			}
		}

		// Object label
		switch(object) {

			case 'field' :

				var field_data = this.field_data_cache[object_id];
				var field_type_config = $.WS_Form.field_type_cache[field_data.type];
				var label_default = field_type_config.label_default;
				break;

			default :

			var label_default = this.get_label_default(object);
		}
		var object_label = $('[data-meta-key="label"]', obj_sidebar_inner).val();
		if(typeof object_label !== 'undefined') {

			this.object_data_scratch.label = (object_label == '') ? label_default : object_label;
		}

		if(save) {


			// Move new object data to appropriate object
			switch(object) {

				case 'form' :

					this.form.label = this.object_data_scratch.label;
					this.form.meta = this.object_data_scratch.meta;

					// Set preview URL for style button
					this.set_preview_url_styler();

					break;

				case 'group' :

					this.group_data_cache[object_id].label = this.object_data_scratch.label;
					this.group_data_cache[object_id].meta = this.object_data_scratch.meta;

					break;

				case 'section' :


					// Optimize breakpoints
					this.breakpoint_optimize(this.object_data_scratch);

					this.section_data_cache[object_id].label = this.object_data_scratch.label;
					this.section_data_cache[object_id].meta = this.object_data_scratch.meta;

					break;

				case 'field' :

					// Optimize breakpoints
					this.breakpoint_optimize(this.object_data_scratch);

					// Optimize orientation breakpoints
					var field_type = (typeof this.object_data_scratch.type !== 'undefined') ? this.object_data_scratch.type : false;
					switch(field_type) {

						case 'checkbox' :
						case 'radio' :

							this.orientation_breakpoint_optimize(this.object_data_scratch);
					}

					this.field_data_cache[object_id].label = this.object_data_scratch.label;
					this.field_data_cache[object_id].meta = this.object_data_scratch.meta;

					break;
			}

			// If scratch is different to current object, save the data
			if(JSON.stringify(this.object_data_scratch) !== object_old) {

				// Loader on
				this.loader_on();

				// Build parameters
				var params = {

					form_id: this.form_id
				};

				// Object data
				params[object] = this.object_data_scratch;

				// Save notification
				$.WS_Form.this.saving_notification(obj);

				// Call AJAX request
				this.api_call(object + '/' + object_id + '/put/', 'POST', params, function(response) {

					switch(object) {

						case 'field' :

							// If there is a meta preview, re-render the field. We run this after the API call finishes in case there is any server side formatting of content.
							if((typeof field_type_config.mask_preview !== 'undefined') && field_type_config.mask_preview) {

								$.WS_Form.this.field_render(obj, $.WS_Form.this.field_data_cache[object_id]);
							}

							break;

						case 'section' :


							break;
					}

					// Loader off
					$.WS_Form.this.loader_off();

					if(typeof success_callback === 'function') { success_callback(); }
				});

			} else if(typeof success_callback === 'function') {

				success_callback();
			}
		}
	}

	// Object - Cancel
	$.WS_Form.prototype.object_cancel = function(obj) {

		// Get object type
		var object = this.get_object_type(obj);

		// Get ID of field
		var object_id = obj.attr('data-id');

		// Render
		switch(object) {

			case 'form' :

				// Reset form title
				$('[data-action="wsf-form-label"]').val($.WS_Form.this.form.label);
				$.WS_Form.this.form_label_id_position();

				// Remove editing class on form edit button
				$('[data-action="wsf-form-settings"]').removeClass('wsf-editing');

				break;

			case 'group' :

				// Render group
				this.group_render(obj);

				// Change tab label
				var object_data = this.get_object_data(object, object_id);
				$('.wsf-group-tab[data-id="' + this.esc_selector(object_id) + '"] a input').val(object_data.label).trigger('change');

				// Remove editing class on tab
				$('.wsf-group-tab[data-id="' + this.esc_selector(object_id) + '"]').removeClass('wsf-editing');

				break;

			case 'section' :

				// Render section
				var object_data = this.get_object_data(object, object_id);
				var section_label = $('.wsf-section[data-id="' + this.esc_selector(object_id) + '"] .wsf-section-label input');
				section_label.val(object_data.label);
				this.input_auto_size_process(section_label, 'wsf-canvas-label-input-dummy', 8);
				$.WS_Form.this.section_render(obj);
				break;

			case 'field' :

				// Render field
				this.field_render(obj);
				break;
		}

		// If we were using scratch, lets reset the classes on the field
		if(this.object_data_scratch !== false) {

			// Get framework
			var object_data = false;

			// Get object data
			switch(object) {

				case 'section' :

					object_data = this.section_data_cache[object_id];
					break;

				case 'field' :

					object_data = this.field_data_cache[object_id];
					break;
			}

			// Add classes
			if(object_data !== false) {

				this.column_classes_render(obj, this.object_data_scratch, false);
				this.column_classes_render(obj, object_data);
			}
		}

		// Remove editing class
		obj.removeClass('wsf-editing');

		// Clear object_data_scratch
		this.object_data_scratch = false;
		this.sidebar_meta_checksum = false;

		// Clear any breakpoint objects
		$('.wsf-breakpoint-sizes.wsf-breakpoint-sizes-initialized').remove();

		// Clear keyup functions
		$.WS_Form.this.keydown = [];
	}

	// Object - Delete
	$.WS_Form.prototype.object_delete = function(obj) {


		// Loader on
		this.loader_on();

		// Hide object
		obj.hide();

		// Get object type
		var object = this.get_object_type(obj);

		// Get object ID
		var object_id = obj.attr('data-id');

		// Remove from cache
		switch(object) {

			case 'group' :

				// Remove object
				obj.remove();

				// Get tab and remember its index
				var tab_obj = $('.wsf-group-tab[data-id="' + this.esc_selector(object_id) + '"]');
				var tab_obj_index = tab_obj.index();

				// Hide tab
				tab_obj.remove();

				// Count tabs
				this.group_tabs_count();

				// Select next closest tab
				tab_obj_index--;
				if(tab_obj_index < 0) { tab_obj_index = 0; }

				// Select new tab
				$('.wsf-group-tabs li.wsf-group-tab').eq(tab_obj_index).find('a').trigger('click');

				// Save current tab index
				this.set_object_meta_value(this.form, 'tab_index', tab_obj_index);

				// Delete from cache
				delete this.group_data_cache[object_id];

				break;

			case 'section' :

				// Remove object
				obj.remove();

				// Update blank fields
				$.WS_Form.this.object_blank_update();

				// Delete from cache
				delete this.section_data_cache[object_id];

				break;

			case 'field' :

				// Remove object
				obj.remove();

				// Update blank fields
				$.WS_Form.this.object_blank_update();

				// Delete from cache
				delete this.field_data_cache[object_id];

				break;
		}

		// Call AJAX request
		this.api_call(object + '/' + object_id + '/delete/', 'POST', false, function(response) {

			// Check multiple field
			$.WS_Form.this.field_check_multiple();

			// Check fields that have required settings
			$.WS_Form.this.fields_setting_error();

			// Loader off
			$.WS_Form.this.loader_off();
		});
	}

	// Download object as JSON file
	$.WS_Form.prototype.object_download = function(obj) {

		// Get object type
		var object = this.get_object_type(obj);

		// Get object ID
		var object_id = obj.attr('data-id');

		// Build downloader
		var downloader_html = '<form id="wsf-object-downloader" action="' + this.esc_attr(ws_form_settings.url_ajax + object + '/' + object_id) + '/download/json" method="post">';

		downloader_html += '<input type="hidden" name="id" value="' + this.esc_attr(this.form_id) + '" />';
		downloader_html += '<input type="hidden" name="_wpnonce" value="' + this.esc_attr(ws_form_settings.x_wp_nonce) + '" />';
		downloader_html += '<input type="hidden" name="' + this.esc_attr(ws_form_settings.wsf_nonce_field_name) + '" value="' + this.esc_attr(ws_form_settings.wsf_nonce) + '" />';

		downloader_html += '</form>';

		// Inject into body
		var downloader = $('body').append(downloader_html);

		// Submit
		$('#wsf-object-downloader').trigger('submit');

		// Remove
		$('#wsf-object-downloader').remove();

		// Reset sidebar
		this.sidebar_reset();
	}

	// Add template to library
	$.WS_Form.prototype.object_template_add = function(obj) {

		// Get object type
		var object = this.get_object_type(obj);

		// Get object ID
		var object_id = obj.attr('data-id');

		// Call AJAX request
		$.WS_Form.this.api_call(object + '/' + object_id + '/template/add/', 'POST', false, function(response) {

			// Sidebar - Toolbox - Open
			$.WS_Form.this.sidebar_open('toolbox');

			// Click the Sections tab
			$('[data-wsf-tab-key="section-selector"]', $('#wsf-sidebar-toolbox')).trigger('click');

			// Handle response from template API endpoing
			$.WS_Form.this.template_api_response(response);

			// Loader off
			$.WS_Form.this.loader_off();
		});
	}

	// Download template as JSON file
	$.WS_Form.prototype.template_download = function(template_id) {

		// Build downloader
		var downloader_html = '<form id="wsf-template-downloader" action="' + this.esc_attr(ws_form_settings.url_ajax + 'template/download/json') + '" method="post">';

		downloader_html += '<input type="hidden" name="template_id" value="' + this.esc_attr(template_id) + '" />';
		downloader_html += '<input type="hidden" name="_wpnonce" value="' + this.esc_attr(ws_form_settings.x_wp_nonce) + '" />';
		downloader_html += '<input type="hidden" name="' + this.esc_attr(ws_form_settings.wsf_nonce_field_name) + '" value="' + this.esc_attr(ws_form_settings.wsf_nonce) + '" />';

		downloader_html += '</form>';

		// Inject into body
		var downloader = $('body').append(downloader_html);

		// Submit
		$('#wsf-template-downloader').trigger('submit');

		// Remove
		$('#wsf-template-downloader').remove();
	}

	// Upload JSON file to object
	$.WS_Form.prototype.object_upload = function(obj) {

		// Remember object
		this.upload_obj = obj;

		// Initiate file selector
		$('#wsf-object-upload-file').val('').trigger('click');
	}

	// Update object from field sidebar
	$.WS_Form.prototype.object_data_update_by_meta_key = function(object, object_data, meta_key) {

		// Read meta key config
		var meta_key_config = $.WS_Form.meta_keys[meta_key];

		// Get type to determine how to render it
		var meta_key_type = meta_key_config.type;

		// Check for key change
		if(typeof $.WS_Form.meta_keys[meta_key].key !== 'undefined') { meta_key = $.WS_Form.meta_keys[meta_key].key; }

		// Read meta_value from form elements
		var field_obj = $('#wsf-sidebar-' + object + ' [data-meta-key="' + this.esc_selector(meta_key) + '"]');
		if(!field_obj.length) { return false; }

		// Get meta_value
		var meta_value = this.get_meta_value_by_obj(field_obj, meta_key_type);

		// Set object property or meta
		if(meta_value !== false) {

			if((typeof meta_key_config.storage !== 'undefined') && (meta_key_config.storage === 'object')) {

				object_data[meta_key] = meta_value;

			} else {

				this.set_object_meta_value(object_data, meta_key, meta_value);
			}
		}

		return meta_value;
	}

	// Get meta value by obj
	$.WS_Form.prototype.get_meta_value_by_obj = function(obj, meta_key_type) {

		var meta_value = false;

		switch(meta_key_type) {

			// Skip data grids
			case 'data_grid' :

				break;

			// Convert checkbox meta value to boolean
			case 'checkbox' :

				meta_value = obj.is(':checked') ? obj.val() : '';
				break;

			// Repeater
			case 'repeater' :

				// Get data
				var repeater = this.sidebar_repeater_get(obj);
				var meta_key = obj.attr('data-meta-key');

				meta_value = [];

				// Get column data
				for(var meta_keys_index in repeater.meta_keys) {

					if(!repeater.meta_keys.hasOwnProperty(meta_keys_index)) { continue; }

					var meta_keys_single = repeater.meta_keys[meta_keys_index];

					// Ensure meta key is configured
					if(typeof $.WS_Form.meta_keys[meta_keys_single] === 'undefined') { continue; }

					// Check for key change
					if(typeof $.WS_Form.meta_keys[meta_keys_single].key !== 'undefined') { meta_keys_single = $.WS_Form.meta_keys[meta_keys_single].key; }

					var repeater_row_index = 0;

					$('[name="' + this.esc_selector(meta_key + '_' + meta_keys_single) + '[]"]').each(function() {

						if(typeof meta_value[repeater_row_index] === 'undefined') { meta_value[repeater_row_index] = {}; }
						var meta_value_cell = $.WS_Form.this.get_meta_value_by_obj($(this), $(this).attr('data-meta-key-type'));
						if(meta_value_cell !== false) { meta_value[repeater_row_index][meta_keys_single] = meta_value_cell; }
						repeater_row_index++;
					});
				}

				break;

			default :

				meta_value = obj.val();
		}

		// Check for null values (e.g. from unpopulated selects)
		if(meta_value == null) { meta_value = ''; }

		return meta_value;
	}

	// Sidebar - Get HTML
	$.WS_Form.prototype.sidebar_html = function(object, object_id, object_data, object_meta, repeater_meta_key, render_wrappers, render_field_wrappers, render_label, buttons, depth, inits, datetime_type) {

		if(typeof object_meta.fieldsets === 'undefined') { return ''; }
		if(typeof repeater_meta_key === 'undefined') { repeater_meta_key = false; }
		if(typeof render_wrappers === 'undefined') { render_wrappers = true; }
		if(typeof render_field_wrappers === 'undefined') { render_field_wrappers = true; }
		if(typeof render_label === 'undefined') { render_label = true; }
		if(typeof buttons === 'undefined') { buttons = true; }
		if(typeof depth === 'undefined') { depth = 1; }
		if(typeof inits === 'undefined') { inits = []; }
		if(typeof datetime_type === 'undefined') { datetime_type = 'datetime-local'; }

		var repeater = (repeater_meta_key !== false);

		if(repeater) {

			render_wrappers = false;
			render_field_wrappers = false;
			render_label = false;
			buttons = false;
		}

		// Get fieldsets
		var fieldsets = object_meta.fieldsets;

		// Tabs HTML
		var tab_count = 0;
		var sidebar_html_tabs = '';
		if((depth == 1) && !repeater) {

			// Build tab UL
			for(var key in fieldsets) {

				if(!fieldsets.hasOwnProperty(key)) { continue; }

				var fieldset = fieldsets[key];

				sidebar_html_tabs += '<li><a href="' + this.esc_url('#wsf-' + object + '-' + key) + '" class="wsf-sidebar-tabs-item" data-wsf-tab-key="' + this.esc_attr(key) + '">' + this.esc_html(fieldset.label) + '</a></li>';

				tab_count++;
			}

			sidebar_html_tabs = '<ul class="wsf-sidebar-tabs wsf-sidebar-tabs-' + tab_count + '" aria-label="' + this.esc_attr(this.language('sidebar_tabs')) + '">' + sidebar_html_tabs + "</ul>\n\n";

			if(tab_count > 1) {

				inits.push('tabs');

			} else {

				sidebar_html_tabs = '';
			}
		}

		// Sidebar HTML
		var sidebar_html = '';

		// Build tab content
		var fieldset_index = 0;

		for(var key in fieldsets) {

			if(!fieldsets.hasOwnProperty(key)) { continue; }

			var fieldset = fieldsets[key];

			if((depth == 1) && !repeater) {

				sidebar_html += this.comment_html(this.language('group') + ' - ' + fieldset.label);
				sidebar_html += '<div id="wsf-' + this.esc_attr(object + '-' + key) + '"' + ((tab_count > 1) ? ' class="wsf-sidebar-tabs-panel"' : '') + '>';
			}

			/* Sidebar classes */
			var sidebar_classes = ['wsf-fieldset'];
			if(typeof fieldset.class !== 'undefined') {

				sidebar_classes = sidebar_classes.concat(fieldset.class);
			}

			sidebar_html += render_wrappers ? '<fieldset class="' + this.esc_attr(sidebar_classes.join(' ')) + '">' : '';

			// Render child fieldset
			if(depth > 1 && fieldset.label) {

				var fieldset_kb_html = '';
				if(typeof fieldset.kb_url !== 'undefined' && fieldset.kb_url) {

					var fieldset_kb_href = this.get_plugin_website_url(fieldset.kb_url, 'sidebar');
					fieldset_kb_html = '<a class="wsf-kb-url wsf-fieldset-kb-url" href="' + this.esc_url(fieldset_kb_href) + '" target="_blank"' + this.esc_attr_tooltip(this.language('field_kb_url'), 'left') + ' tabindex="-1">' + this.svg('question-circle') + '</a>';
				}

				sidebar_html += '<legend><span class="wsf-fieldset-legend-label">' + fieldset.label + '</span>' + fieldset_kb_html + '</legend>';
			}

			// Render fieldset variables
			if(typeof fieldset.meta_keys !== 'undefined') {

				for(var key in fieldset.meta_keys) {

					if(!fieldset.meta_keys.hasOwnProperty(key)) { continue; }

					var sidebar_html_options = '';
					var sidebar_html_options_object = {};

					var meta_key = fieldset.meta_keys[key];

					// Check to see if meta_key is defined
					if(typeof $.WS_Form.meta_keys[meta_key] === 'undefined') {

						this.error('error_meta_key', meta_key);
						continue;
					}

					// Read meta key config
					var meta_key_config = $.WS_Form.meta_keys[meta_key];

					// meta_key override
					if(typeof meta_key_config.key !== 'undefined') { meta_key = meta_key_config.key; }

					// Option check
					if(typeof meta_key_config.option_check !== 'undefined') {

						if($.WS_Form.settings_plugin[meta_key_config.option_check]) { continue; }
					}

					// Condition
					if(typeof meta_key_config.condition !== 'undefined') {

						for(var condition_index in meta_key_config.condition) {

							if(!meta_key_config.condition.hasOwnProperty(condition_index)) { continue; }

							var condition = meta_key_config.condition[condition_index];

							// Push condition to sidebar conditions
							this.sidebar_conditions.push({'logic': condition.logic, 'meta_key': condition.meta_key, 'meta_value': condition.meta_value, 'show': meta_key, 'logic_previous': (typeof condition.logic_previous !== 'undefined') ? condition.logic_previous : '&&', 'type': (typeof condition.type !== 'undefined') ? condition.type : 'sidebar_meta_key'});

							// Initialize
							inits.push('conditions');
						}
					}

					// Get required
					var meta_key_required = (typeof meta_key_config.required !== 'undefined') ? meta_key_config.required : false;

					// Get label
					var meta_key_label = meta_key_config.label;

					// Get type to determine how to render it
					var meta_key_type = meta_key_config.type;

					// Get meta value
					var meta_value_fallback = (typeof meta_key_config.fallback !== 'undefined') ? meta_key_config.fallback : false;
					var meta_value_default = (meta_value_fallback === false) ? ((typeof meta_key_config.default !== 'undefined') ? meta_key_config.default : '') : meta_value_fallback;
					if((typeof meta_key_config.storage !== 'undefined') && (meta_key_config.storage === 'object')) {

						var meta_value = (typeof object_data[meta_key] !== 'undefined') ? object_data[meta_key] : meta_value_default;

					} else {

						var meta_value = this.get_object_meta_value(object_data, meta_key, meta_value_default, true);
					}

					// Datetime types
					if(meta_key == 'input_type_datetime') { datetime_type = meta_value; }

					// Build help HTML
					if((typeof meta_key_config.help !== 'undefined') && ($.WS_Form.settings_plugin.helper_field_help || (typeof meta_key_config.help_force !== 'undefined' ? meta_key_config.help_force : false)) && !repeater) {

						var sidebar_html_help = '<div class="wsf-helper">' + meta_key_config.help + '</div>';

					} else {

						var sidebar_html_help = '';
					}

					// Build label HTML. Static content and repeaters are not a single form control.
					var sidebar_html_label_static = (
						(meta_key_type == 'buttons') ||
						(meta_key_type == 'form_embed') ||
						(meta_key_type == 'repeater')
					);
					var sidebar_html_label_for = sidebar_html_label_static ? '' : ' for="wsf_' + this.esc_attr(meta_key) + '"';
					var sidebar_html_label_tag = sidebar_html_label_static ? 'span' : 'label';
					var sidebar_html_label = (repeater || (typeof meta_key_label === 'undefined')) ? '' : '<' + sidebar_html_label_tag + ' class="wsf-label"' + sidebar_html_label_for + '>' + meta_key_label + (meta_key_required ? ' <span class="wsf-required"></span>' : '') + '</' + sidebar_html_label_tag + '>';

					// Field attributes - Standard (class_field: string or string[] from PHP JSON)
					var class_field = '';
					var cf = meta_key_config.class_field;
					if((typeof cf !== 'undefined') && (cf !== null)) {

						if(Array.isArray(cf)) {

							var cf_parts = [];
							var cf_i;
							var cf_t;

							for(cf_i = 0; cf_i < cf.length; cf_i++) {

								if(typeof cf[cf_i] === 'string') {

									cf_t = cf[cf_i].trim();
									if(cf_t !== '') {

										cf_parts.push(cf_t);
									}
								}
							}

							if(cf_parts.length > 0) {

								class_field = ' ' + cf_parts.join(' ');
							}

						} else if((typeof cf === 'string') && (cf !== '')) {

							class_field = ' ' + cf.trim();
						}
					}

					var field_attributes = ' ' + (repeater ? ' name="' + this.esc_attr(repeater_meta_key + '_' + meta_key) + '[]"' : 'id="wsf_' + this.esc_attr(meta_key) + '"') + ' class="wsf-field' + this.esc_attr(class_field) + (repeater ? ' wsf-field-small' : '') + '" data-meta-key="' + this.esc_attr(meta_key) + '" data-meta-key-type="' + this.esc_attr(meta_key_type) + '"';

					// Field options
					var meta_key_options = [];

					// Field options - Required setting
					if((typeof meta_key_config.required_setting !== 'undefined') && meta_key_config.required_setting) {

						var required_setting = true;

						// Check to see if a global setting exists
						if((typeof meta_key_config.required_setting_global_meta_key !== 'undefined') && meta_key_config.required_setting_global_meta_key) {

							var required_setting_global_meta_key = meta_key_config.required_setting_global_meta_key;

							// Check to see if a global override setting exists
							if(
								(typeof $.WS_Form.settings_plugin[required_setting_global_meta_key] !== 'undefined') &&
								($.WS_Form.settings_plugin[required_setting_global_meta_key] != '')
							) {
								// Override placeholder
								meta_key_config.placeholder = this.language('sidebar_placeholder_global_setting');

								// Not required because global setting value exists
								required_setting = false;
							}
						}

						if(required_setting) {

							meta_key_options.push('<li class="wsf-required-setting">' + this.svg('warning') + '</li>');

							field_attributes += ' data-required-setting';

							inits.push('required-setting');
						}
					}

					// Field options - Knowledge base
					if(
						(typeof meta_key_config.kb_url !== 'undefined') &&
						meta_key_config.kb_url &&
						!repeater &&
						(meta_key_type !== 'form_embed')
					) {

						var meta_key_kb_href = this.get_plugin_website_url(meta_key_config.kb_url, 'sidebar');
						meta_key_options.push('<li><a class="wsf-kb-url" href="' + this.esc_url(meta_key_kb_href) + '" target="_blank"' + this.esc_attr_tooltip(this.language('field_kb_url'), 'top-right') + ' tabindex="-1">' + this.svg('question-circle') + '</a></li>');
					}

					// Field options - Compatibility
					if((typeof meta_key_config.compatibility_url !== 'undefined') && $.WS_Form.settings_plugin.helper_compatibility && !repeater) {

						meta_key_options.push('<li><a class="wsf-compatibility" href="' + this.esc_url(meta_key_config.compatibility_url) + '" target="_blank"' + this.esc_attr_tooltip(this.language('attribute_compatibility'), 'top-right') + ' tabindex="-1">' + this.svg('markup') + '</a></li>');
					}

					// Field options - Calc
					if(
						(object === 'field') &&
						(typeof meta_key_config.calc !== 'undefined')
					) {

						var field_type = object_data.type;
						var field_type_config = $.WS_Form.field_type_cache[field_type];
						var calc_in = (typeof field_type_config.calc_in !== 'undefined') ? field_type_config.calc_in : false;
						var calc_for_type = (typeof meta_key_config.calc_for_type !== 'undefined') ? meta_key_config.calc_for_type : false;

						// Only show calc icon if this field can accept calculated input and meta key type matches or calc_for_type is not specified
						if(
							calc_in &&
							(
								(calc_for_type === false) ||
								(calc_for_type === meta_key_type)
							)
						) {

							meta_key_options.push('<li><div data-action="wsf-calc" data-option-meta-key="' + this.esc_attr(meta_key) + '"' + this.esc_attr_tooltip(this.language('calc'), 'top-right') + '>' + this.svg('calc') + '</div></li>');
							inits.push('calc');
						}
					}

					// Field options - Select list
					if(typeof meta_key_config.select_list === 'object') {

						meta_key_options.push('<li><div data-action="wsf-select-list" data-option-meta-key="' + this.esc_attr(meta_key) + '"' + this.esc_attr_tooltip(this.language('select_list'), 'top-right') + '>' + this.svg('menu') + '</div></li>');

						inits.push('select-list');
					}

					// Field options - Variable helper
					if(
						((typeof meta_key_config.variable_helper !== 'undefined') && meta_key_config.variable_helper) ||

						// Legacy support for add-ons that specify select_list = true
						((typeof meta_key_config.select_list !== 'undefined') && (meta_key_config.select_list === true)) 
					) {
						meta_key_options.push('<li><div data-action="wsf-variable-helper" data-option-meta-key="' + this.esc_attr(meta_key) + '"' + ((typeof meta_key_config.variable_helper_group_id !== 'undefined') ? (' data-group-id="' + this.esc_attr(meta_key_config.variable_helper_group_id) + '"') : '') + this.esc_attr_tooltip(this.language('variable_helper'), 'top-right') + '>' + this.svg('hash') + '</div></li>');

						inits.push('variable-helper');
					}

					// Field options - Auto map
					if((typeof meta_key_config.auto_map !== 'undefined') && !repeater) {

						meta_key_options.push('<li><div data-action="wsf-auto-map" data-option-meta-key="' + this.esc_attr(meta_key) + '" data-object="' + this.esc_attr(object) + '" data-object-id="' + this.esc_attr(object_id) + '"' + this.esc_attr_tooltip(this.language('auto_map'), 'top-right') + '>' + this.svg('exchange') + '</div></li>');

						inits.push('auto-map');
					}

					// Field options - API reload
					if((typeof meta_key_config.reload !== 'undefined')) {

						var reload_config = meta_key_config.reload;

						// Reload attributes
						var reload_attributes = '';
						if(typeof reload_config.action_id !== 'undefined') { reload_attributes += ' data-action-id="' + this.esc_attr(reload_config.action_id) + '"'; }
						if(typeof reload_config.action_id_meta_key !== 'undefined') { reload_attributes += ' data-action-id-meta-key="' + this.esc_attr(reload_config.action_id_meta_key) + '"'; }
						if(typeof reload_config.list_id_meta_key !== 'undefined') { reload_attributes += ' data-list-id-meta-key="' + this.esc_attr(reload_config.list_id_meta_key) + '"'; }
						if(typeof reload_config.list_sub_id_meta_key !== 'undefined') { reload_attributes += ' data-list-sub-id-meta-key="' + this.esc_attr(reload_config.list_sub_id_meta_key) + '"'; }
						reload_attributes += ' data-method="' + this.esc_attr(reload_config.method) + '"';
						if(repeater) { reload_attributes += ' data-repeater-meta-key="' + this.esc_attr(repeater_meta_key) + '"'; }

						meta_key_options.push('<li><span data-action="wsf-api-reload"' + reload_attributes + ' data-meta-key-for="' + this.esc_attr(meta_key) + '"' + this.esc_attr_tooltip(this.language('action_api_reload'), 'top-right') + '>' + this.svg('reload') + '</span></li>');

						inits.push('options-action-reload');
					}

					// Field options - Build
					var meta_key_options_html = '';
					if(meta_key_options.length > 0) {

						meta_key_options_html = '<ul class="wsf-meta-key-options">' + meta_key_options.join('') + '</ul>';
					}

					// Default option (Use for inheriting parent values)
					if(typeof meta_key_config.options_default !== 'undefined') {

						// Get default options
						var options_default_label = false;
						var options_default_meta_key = meta_key_config.options_default;

						// Read default meta key config
						var meta_key_config_default = $.WS_Form.meta_keys[options_default_meta_key];

						// Get default value of default meta key
						var meta_value_default = (typeof meta_key_config_default.default !== 'undefined') ? meta_key_config_default.default : false;

						// Determine default meta value from form object meta value
						var options_default_meta_value = this.get_object_meta_value(this.form, options_default_meta_key, meta_value_default);

						if(options_default_meta_value) {

							var options_default_meta_key = $.WS_Form.meta_keys[options_default_meta_key];

							switch(options_default_meta_key.type) {

								case 'select' :

									if(typeof options_default_meta_key.options !== 'undefined') {

										var options_default_options = options_default_meta_key.options;

										for(var options_default_options_index in options_default_options) {

											if(!options_default_options.hasOwnProperty(options_default_options_index)) { continue; }
											if(typeof options_default_options[options_default_options_index] === 'function') { continue; }

											var options_default_value = options_default_options[options_default_options_index].value;
											if(options_default_value != options_default_meta_value) { continue; }

											options_default_label = options_default_options[options_default_options_index].text;
										}
									}
									break;

								default :

									options_default_label = options_default_meta_value;
							}
						}

						// Determine if it should be selected
						var option_selected = (meta_value == 'default') ? ' selected' : '';

						// Build option
						sidebar_html_options += '<option value="default"' + option_selected + '>' + this.language('default') + ((options_default_label !== false) ? ' (' + options_default_label + ')' : '') + "</option>\n";
					}

					// Build options HTML
					if(typeof meta_key_config.options !== 'undefined') {

						// Get options
						var meta_key_options = meta_key_config.options;

						// Option filtering by framework (e.g. to only show label positions available for the current framework)
						var meta_key_options_filter = false;
						if(typeof meta_key_config.options_framework_filter !== 'undefined') {

							// Get options filter from framework
							if(typeof this.framework[meta_key_config.options_framework_filter] !== 'undefined') {

								meta_key_options_filter = this.framework[meta_key_config.options_framework_filter];
							}
						}

						// Pre-defined options
						switch(meta_key_options) {

							case 'sections' :

								// Check cache
								if(typeof this.meta_key_options_cache.sections !== 'undefined') {

									// Cached version found, so set meta_key_options to copy of that cached data
									var meta_key_options = $.extend(true, [], this.meta_key_options_cache.sections);
									break;
								}

								// Clear options
								var meta_key_options = [];

								// Filter
								var section_filter_attribute = (typeof meta_key_config.section_filter_attribute !== 'undefined') ? meta_key_config.section_filter_attribute : false;

								// Build options
								for(var section_index in this.section_data_cache) {

									if(!this.section_data_cache.hasOwnProperty(section_index)) { continue; }

									var section = this.section_data_cache[section_index];
									
									switch(section_filter_attribute) {

										case 'section_repeatable' :

											var section_repeatable = this.get_object_meta_value(section, 'section_repeatable', false);
											if(!section_repeatable) { continue; }
											break;
									}

									var text = section.label;

									meta_key_options.push({'value': section.id, 'text': text + ' (' + this.language('id') + ': ' + section.id + ')', 'type': section.type});
								}

								// Sort options alphabetically
								meta_key_options.sort(function(a, b) {

									if(a.text < b.text) { return -1; }
									if(a.text > b.text) { return 1; }
									return 0;
								});

								// Store to cache
								this.meta_key_options_cache.sections = $.extend(true, [], meta_key_options);

								break;

							case 'fields' :

								// Filter by mappable?
								var fields_filter_mappable = (

									(typeof meta_key_config.fields_filter_mappable === 'undefined') ||
									meta_key_config.fields_filter_mappable
								);

								// Build cache key
								var cache_key = 'fields' + (fields_filter_mappable ? '_mappable' : '');

								// Check cache
								if(typeof this.meta_key_options_cache[cache_key] !== 'undefined') {

									// Cached version found, so set meta_key_options to copy of that cached data
									var meta_key_options = $.extend(true, [], this.meta_key_options_cache[cache_key]);
									break;
								}

								// Build options
								var meta_key_options = this.options_fields(fields_filter_mappable);

								// Store to cache
								this.meta_key_options_cache[cache_key] = $.extend(true, [], meta_key_options);

								break;

							case 'data_source' :

								// Check cache
								if(typeof this.meta_key_options_cache.data_source !== 'undefined') {

									// Cached version found, so set meta_key_options to copy of that cached data
									var meta_key_options = $.extend(true, [], this.meta_key_options_cache.data_source);
									break;
								}

								// Build options
								var meta_key_options = this.options_data_sources();

								// Store to cache
								this.meta_key_options_cache.data_source = $.extend(true, [], meta_key_options);

								break;

							case 'action_api_populate' :

								var meta_key_options = [];

								break;

							default :

								var meta_key_options = $.extend(true, [], meta_key_options);
						}

						// Insert blank option
						if(typeof meta_key_config.options_blank !== 'undefined') {

							meta_key_options.unshift({'value': '', 'text': meta_key_config.options_blank, 'disabled_never': true});
						}

						// Filters
						var fields_filter_type = (typeof meta_key_config.fields_filter_type !== 'undefined') ? meta_key_config.fields_filter_type : false;
						var fields_filter_type_exclude = (typeof meta_key_config.fields_filter_type_exclude !== 'undefined') ? meta_key_config.fields_filter_type_exclude : false;
						var fields_filter_attribute = (typeof meta_key_config.fields_filter_attribute !== 'undefined') ? meta_key_config.fields_filter_attribute : false;
						var fields_filter_include_self = (typeof meta_key_config.fields_filter_include_self !== 'undefined') ? meta_key_config.fields_filter_include_self : false;

						// Build options
						var optgroup_last = false;
						for(var meta_key_option_index in meta_key_options) {

							if(!meta_key_options.hasOwnProperty(meta_key_option_index)) { continue; }
							if(typeof meta_key_options[meta_key_option_index] === 'function') { continue; }

							// Option single
							var meta_key_option = meta_key_options[meta_key_option_index];

							// Filter - By Field Type
							if(fields_filter_type !== false) {

								// Filter by field type
								if(typeof meta_key_option.type !== 'undefined') {

									// Skip option if it does not match filter requirements
									if(fields_filter_type.indexOf(meta_key_option.type) === -1) { continue; }

									// Skip same field
									if(
										!fields_filter_include_self &&
										(meta_key_option.value == object_id)
									) {
										continue;
									}
								}
							}

							// Filter - By Field Type - Exclude
							if(fields_filter_type_exclude !== false) {

								// Filter by field type
								if(typeof meta_key_option.type !== 'undefined') {

									// Skip option if it does not match filter requirements
									if(fields_filter_type_exclude.indexOf(meta_key_option.type) !== -1) { continue; }

									// Skip same field
									if(
										!fields_filter_include_self &&
										(meta_key_option.value == object_id)

									) { continue; }
								}
							}

							// Filter - By Field Type Attribute
							if(fields_filter_attribute !== false) {

								// Read field
								if(
									(typeof meta_key_option.type !== 'undefined') &&
									(typeof $.WS_Form.field_type_cache[meta_key_option.type] !== 'undefined')
								) {

									// Get field config
									var field_config = $.WS_Form.field_type_cache[meta_key_option.type];

									// Skip option if it does not match filter requirements
									var attribute_found = fields_filter_attribute.find(function(attribute) {

										return (

											(typeof field_config[attribute] !== 'undefined') &&
											field_config[attribute]
										);
									});
									if(!attribute_found) { continue; }
								}
							}

							// Option value
							var option_value = meta_key_option.value;

							// Filter array
							if((meta_key_options_filter !== false) && (meta_key_options_filter.indexOf(option_value) == -1)) { continue; }

							// Option text
							var option_text = meta_key_option.text;

							// Determine if it should be selected
							if(meta_value === null) { meta_value = ''; }
							var option_selected = ((typeof meta_value === 'object') ? (meta_value.indexOf(option_value) !== -1) : (meta_value == option_value)) ? ' selected' : '';

							// Determine if it should be disabled
							var meta_key_option_disabled = (typeof meta_key_option.disabled !== 'undefined') ? meta_key_option.disabled : false;
							var option_disabled = meta_key_option_disabled ? ' disabled' : '';

							// Determine if it should be disabled always (prevents unique functionality from not disabling fields)
							var meta_key_option_disabled_always = (typeof meta_key_option.disabled_always !== 'undefined') ? meta_key_option.disabled_always : false;
							var option_disabled_always = meta_key_option_disabled_always ? ' data-disabled-always' : '';

							// Determine if it should never be disabled (prevents 'Select...' from being disabled)
							var meta_key_option_disabled_never = (typeof meta_key_option.disabled_never !== 'undefined') ? meta_key_option.disabled_never : false;
							var option_disabled_never = meta_key_option_disabled_never ? ' data-disabled-never' : '';

							// Check for optgroup
							var optgroup = (typeof meta_key_option.optgroup !== 'undefined') ? meta_key_option.optgroup : false;
							if(optgroup !== optgroup_last) {

								// Close last optgroup
								if(optgroup_last !== false) {

									sidebar_html_options += '</optgroup>';
								}

								// Open optgroup
								sidebar_html_options += '<optgroup label="' + this.esc_attr(optgroup) + '">';

								// Remember optgroup
								optgroup_last = optgroup;
							}
							// Build option
							sidebar_html_options += '<option value="' + this.esc_attr(option_value) + '"' + option_selected + option_disabled + option_disabled_always + option_disabled_never + '>' + this.esc_html(option_text) + "</option>\n";
							sidebar_html_options_object[this.esc_html(option_value)] = this.esc_html(option_text);
						}

						// Close last optgroup
						if(optgroup_last !== false) {

							sidebar_html_options += '</optgroup>';
						}
					}

					// Select - Legacy support
					if(meta_key_type == 'select_ajax') {

						meta_key_type = 'select';
						meta_key_config.select2 = true;
					}

					// Enable Select2 on mousedown if there are a lot of options
					if(
						$.WS_Form.settings_plugin.helper_select2_on_mousedown &&
						(meta_key_options.length > 20)
					) {
						meta_key_config.select2 = true;
						meta_key_config.select2_on_mousedown = true;
					}

					var select2 = (typeof meta_key_config.select2 !== 'undefined') ? meta_key_config.select2 : false;

					if(select2) {

						field_attributes += ' data-wsf-select2';

						// Select2 on mousedown
						if((typeof meta_key_config.select2_on_mousedown !== 'undefined') ? meta_key_config.select2_on_mousedown : false) {

							field_attributes += ' data-wsf-select2-on-mousedown';
						}

						var select_ajax_method_search = (typeof meta_key_config.select_ajax_method_search !== 'undefined') ? meta_key_config.select_ajax_method_search : false;
						var select_ajax_method_cache = (typeof meta_key_config.select_ajax_method_cache !== 'undefined') ? meta_key_config.select_ajax_method_cache : false;
						var select_ajax_placeholder = (typeof meta_key_config.select_ajax_placeholder !== 'undefined') ? meta_key_config.select_ajax_placeholder : false;

						// AJAX
						if(select_ajax_method_search) {

							// Add field attribute
							field_attributes += ' data-select-ajax-method-search="' + this.esc_attr(select_ajax_method_search) + '"';
							field_attributes += select_ajax_method_cache ? ' data-select-ajax-method-cache="' + this.esc_attr(select_ajax_method_cache) + '"' : '';
							field_attributes += select_ajax_placeholder ? ' data-select-ajax-placeholder="' + this.esc_attr(select_ajax_placeholder) + '"' : '';
							var select_ajax_id = Array.isArray(meta_value) ? meta_value.join(',') : meta_value;
							if(select_ajax_id) { field_attributes += ' data-select-ajax-id="' + this.esc_attr(select_ajax_id) + '"'; }

							// Initialize
							inits.push('select2-ajax');

						} else {

							// Initialize
							inits.push('select2');
						}

						// Tags (Pills)
						var select_tags = (typeof meta_key_config.select2_tags !== 'undefined') ? meta_key_config.select2_tags : false;
						field_attributes += select_tags ? ' data-tags="true"' : '';

						// Build default options
						if(!select_ajax_method_cache && (typeof meta_value === 'object')) {

							for(var meta_value_index in meta_value) {

								if(!meta_value.hasOwnProperty(meta_value_index)) { continue; }
								if(typeof meta_value[meta_value_index] === 'function') { continue; }

								var meta_value_single = meta_value[meta_value_index];

								// If it doesn't already exist in the options
								if(typeof sidebar_html_options_object[meta_value_single] === 'undefined') {

									// Build option
									sidebar_html_options += '<option value="' + this.esc_attr(meta_value_single) + '" selected>' + this.esc_html(meta_value_single) + "</option>\n";
									sidebar_html_options_object[meta_value_single] = meta_value_single;
								}
							}
						}
					}

					// Build select number options
					if(meta_key_type == 'select_number') {

						// Get minimum and maximum values
						var minimum = (typeof meta_key_config.minimum !== 'undefined') ? meta_key_config.minimum : 1;
						var maximum = (typeof meta_key_config.maximum !== 'undefined') ? meta_key_config.maximum : 100;
						if(maximum == 'framework_column_count') { maximum = ($.WS_Form.settings_plugin.framework_column_count - 1); }

						for(var option_value = minimum; option_value <= maximum; option_value++) {

							// Determine if it should be selected
							var option_selected = (meta_value == option_value) ? ' selected' : '';

							// Build option
							sidebar_html_options += '<option value="' + this.esc_attr(option_value) + '"' + option_selected + '>' + this.esc_html(option_value) + "</option>\n";
						}

						// Change to normal select
						meta_key_type = 'select';
					}

					// Field attributes - Mask placeholder
					if(typeof meta_key_config.mask_placeholder !== 'undefined') {

						var placeholder = meta_key_config.mask_placeholder;

						// Check for custom invalid feedback mask (This allows for invalid feedback masks per field type)
						if(meta_key === 'invalid_feedback') {

							var field_type = object_data.type;
							var field_type_config = $.WS_Form.field_type_cache[field_type];
							placeholder = (typeof field_type_config.invalid_feedback !== 'undefined') ? field_type_config.invalid_feedback : placeholder;
						}

						// Add data-placeholder to field attributes
						field_attributes += ' data-placeholder="' + this.esc_attr(placeholder) + '"';
						if(meta_key_config.strip_tags) { field_attributes += ' data-placeholder-strip-tags'; }

						// Initialize
						inits.push('placeholders');
					}

					// Field attributes - Placeholder
					if(typeof meta_key_config.placeholder !== 'undefined') {

						// Add placeholder to field attributes
						field_attributes += ' placeholder="' + this.esc_attr(meta_key_config.placeholder) + '"';
					}

					// Field attributes - Multiple
					if(typeof meta_key_config.multiple !== 'undefined') {

						// Add multiple to field attributes
						field_attributes += ' multiple';
					}

					// Field attributes - Rows
					if(typeof meta_key_config.rows !== 'undefined') {

						// Add rows to field attributes
						field_attributes += ' rows="' + this.esc_attr(meta_key_config.rows) + '"';
					}

					// Field attributes - Data change
					if((typeof meta_key_config.data_change !== 'undefined')) {

						// Add reload on change to field attributes
						field_attributes += ' data-change-event="' + this.esc_attr(meta_key_config.data_change.event) + '"';
						field_attributes += ' data-change-action="' + this.esc_attr(meta_key_config.data_change.action) + '"';
					}

					// Field attributes - Fields toggle
					if((typeof meta_key_config.fields_toggle !== 'undefined')) {

						// Add fields toggle to field attributes
						field_attributes += ' data-fields-toggle';
					}

					// Field attributes - Min, Max, Step, Max length
					if(typeof meta_key_config.min !== 'undefined') { field_attributes += ' min="' + parseFloat(meta_key_config.min) + '"'; }
					if(typeof meta_key_config.max !== 'undefined') { field_attributes += ' max="' + parseFloat(meta_key_config.max) + '"'; }
					if(typeof meta_key_config.step !== 'undefined') { field_attributes += ' step="' + parseFloat(meta_key_config.step) + '"'; }
					if(typeof meta_key_config.max_length !== 'undefined') { field_attributes += ' maxlength="' + parseInt(meta_key_config.max_length, 10) + '"'; }

					// Field attributes - Options - Action
					if(((typeof meta_key_config.options_action_id !== 'undefined') || (typeof meta_key_config.options_action_id_meta_key !== 'undefined')) && (typeof meta_key_config.options_action_api_populate !== 'undefined')) {

						if(typeof meta_key_config.options_action_id !== 'undefined') { field_attributes += ' data-options-action-id="' + this.esc_attr(meta_key_config.options_action_id) + '"'; }
						if(typeof meta_key_config.options_action_id_meta_key !== 'undefined') { field_attributes += ' data-options-action-id-meta-key="' + this.esc_attr(meta_key_config.options_action_id_meta_key) + '"'; }
						if(typeof meta_key_config.options_list_id_meta_key !== 'undefined') { field_attributes += ' data-options-list-id-meta-key="' + this.esc_attr(meta_key_config.options_list_id_meta_key) + '"'; }
						if(typeof meta_key_config.options_list_sub_id_meta_key !== 'undefined') { field_attributes += ' data-options-list-sub-id-meta-key="' + this.esc_attr(meta_key_config.options_list_sub_id_meta_key) + '"'; }
						field_attributes += ' data-options-action-api-populate="' + this.esc_attr(meta_key_config.options_action_api_populate) + '"';
						field_attributes += ' data-object="' + this.esc_attr(object) + '"';
						field_attributes += ' data-object-id="' + this.esc_attr(object_id) + '"';
						if(repeater) { field_attributes += ' data-repeater-meta-key="' + this.esc_attr(repeater_meta_key) + '"'; }

						inits.push('options-action');
					}

					// Field attributes - Required
					if(meta_key_required) { field_attributes += ' required'; }

					// Field attributes - Disabled
					if((typeof meta_key_config.disabled !== 'undefined') && meta_key_config.disabled) {

						field_attributes += ' disabled';
					}

					// Field attributes - Additional
					if(typeof meta_key_config.attributes !== 'undefined') {

						for(var attribute in meta_key_config.attributes) {

							if(!meta_key_config.attributes.hasOwnProperty(attribute)) { continue; }

							var attribute_value = meta_key_config.attributes[attribute];
							field_attributes += ' ' + attribute + '="' + this.esc_attr(attribute_value) + '"';
						}
					}

					// Field attributes - Column toggle
					if((typeof meta_key_config.column_toggle_meta_key !== 'undefined') && (typeof meta_key_config.column_toggle_column_id !== 'undefined')) {

						field_attributes += ' data-column-toggle-meta-key="' + this.esc_attr(meta_key_config.column_toggle_meta_key) + '"';
						field_attributes += ' data-column-toggle-column-id="' + this.esc_attr(meta_key_config.column_toggle_column_id) + '"';

						inits.push('column-toggle');
					}

					// Add meta key to cache
					if(!repeater) {

						this.object_meta_cache.push({'meta_key': meta_key, 'meta_key_type': meta_key_type, 'meta_value': meta_value});
					}

					// Check to see if this field should render if groups_group is present
					if(typeof meta_key_config.show_if_groups_group !== 'undefined') {

						var field_type = object_data.type;
						var field_type_config = $.WS_Form.field_type_cache[field_type];

						var data_source = (typeof field_type_config.data_source !== 'undefined') ? field_type_config.data_source : false;

						// Get data source ID
						if(
							(typeof data_source.id !== 'undefined') &&
							(typeof $.WS_Form.meta_keys[data_source.id] !== 'undefined')
						) {

							// Read meta key config
							var data_source_meta_key_config = $.WS_Form.meta_keys[data_source.id]

							// Check if data grid has groups_group set
							var groups_group = (typeof data_source_meta_key_config.groups_group !== 'undefined') ? data_source_meta_key_config.groups_group : false;

							// Render as hidden value
							if(groups_group !== meta_key_config.show_if_groups_group) {

								meta_key_type = 'hidden';
								meta_value = '';
							}
						}
					}

					// Process by meta key type
					switch(meta_key_type) {

						// Checkbox
						case 'checkbox' :

							var meta_key_checked = (
								(meta_value == 'on') ||
								((typeof meta_key_config.checked !== 'undefined') && meta_key_config.checked)
							) ? ' checked' : '';
							var sidebar_html_field = meta_key_options_html + '<input type="checkbox"' + field_attributes + meta_key_checked + ' />' + sidebar_html_label + sidebar_html_help;
							break;

						// Select
						// RegEx Filter
						case 'select' :
						case 'regex_filter' :
						case 'data_grid_field' :

							var sidebar_html_field = meta_key_options_html + sidebar_html_label + '<select' + field_attributes + '>' + sidebar_html_options + '</select>' + sidebar_html_help;
							break;

						// Text Editor
						case 'text_editor' :

							field_attributes += (typeof meta_key_config.css !== 'undefined') ? ' data-helper-css="' + this.esc_attr(meta_key_config.css) + '"' : '';
							var sidebar_html_field = meta_key_options_html + sidebar_html_label + '<textarea data-text-editor="true"' + field_attributes + '>' + this.esc_html(meta_value, true) + '</textarea>' + sidebar_html_help;
							inits.push('text-editor');
							break;

						// HTML Editor
						case 'html_editor' :

							field_attributes += (typeof meta_key_config.mode !== 'undefined') ? ' data-html-editor-mode="' + this.esc_attr(meta_key_config.mode) + '"' : '';
							var sidebar_html_field = meta_key_options_html + sidebar_html_label + '<textarea data-html-editor="true"' + field_attributes + '>' + this.esc_html(meta_value, true) + '</textarea>' + sidebar_html_help;
							inits.push('html-editor');
							break;

						// Textarea
						case 'textarea' :

							var sidebar_html_field = meta_key_options_html + sidebar_html_label + '<textarea' + field_attributes + '>' + this.esc_html(meta_value, true) + '</textarea>' + sidebar_html_help;
							break;

						// Number
						case 'number' :

							var sidebar_html_field = meta_key_options_html + sidebar_html_label + '<input type="number"' + field_attributes + ' value="' + this.esc_attr(meta_value) + '"' + ' />' + sidebar_html_help;
							inits.push('number');
							break;

						// Range
						case 'range' :

							field_attributes += (typeof meta_key_config.range_value_mask !== 'undefined') ? ' data-range-value-mask="' + this.esc_attr(meta_key_config.range_value_mask) + '"' : '';
							var sidebar_html_field = meta_key_options_html + sidebar_html_label + '<input type="range"' + field_attributes + ' value="' + this.esc_attr(meta_value) + '"' + ' /><small id="wsf_' + this.esc_attr(meta_key) + '_range_value"></small>' + sidebar_html_help;
							inits.push('range');
							break;

						// Password
						case 'password' :

							var sidebar_html_field = meta_key_options_html + sidebar_html_label + '<input type="password"' + field_attributes + ' value="' + this.esc_attr(meta_value) + '"' + ' autocomplete="new-password" />' + sidebar_html_help;
							break;

						// Email
						case 'email' :

							var sidebar_html_field = meta_key_options_html + sidebar_html_label + '<input type="email"' + field_attributes + ' value="' + this.esc_attr(meta_value) + '"' + ' />' + sidebar_html_help;
							break;

						// Tel
						case 'tel' :

							var sidebar_html_field = meta_key_options_html + sidebar_html_label + '<input type="tel"' + field_attributes + ' value="' + this.esc_attr(meta_value) + '"' + ' />' + sidebar_html_help;
							break;

						// URL
						case 'url' :

							var sidebar_html_field = meta_key_options_html + sidebar_html_label + '<input type="url"' + field_attributes + ' value="' + this.esc_attr(meta_value) + '"' + ' />' + sidebar_html_help;
							break;

						// Date/Time
						case 'datetime' :

							var sidebar_html_field = meta_key_options_html + sidebar_html_label + '<input type="' + this.esc_attr(datetime_type) + '"' + field_attributes + ' value="' + this.esc_attr(meta_value) + '"' + ' />' + sidebar_html_help;
							inits.push('datetime');
							break;

						// Color
						case 'color' :

							var sidebar_html_field = meta_key_options_html + sidebar_html_label + '<input type="color"' + field_attributes + ' value="' + this.esc_attr(meta_value) + '"' + ' />' + sidebar_html_help;
							break;

						// Breakpoint sizes
						case 'breakpoint_sizes' :

							var sidebar_html_field = '<div class="wsf-breakpoint-sizes" data-object="' + this.esc_attr(object) + '" data-id="' + this.esc_attr(object_id) + '" data-meta-key="' + this.esc_attr(meta_key) + '"></div>';
							inits.push('breakpoint-sizes');
							break;

						// Orientation Breakpoint sizes
						case 'orientation_breakpoint_sizes' :

							var sidebar_html_field = '<div class="wsf-orientation-breakpoint-sizes" data-object="' + this.esc_attr(object) + '" data-id="' + this.esc_attr(object_id) + '" data-meta-key="' + this.esc_attr(meta_key) + '"></div>';
							inits.push('orientation-breakpoint-sizes');
							break;

						// Data grid
						case 'data_grid' :

							var sidebar_html_field = '<fieldset class="wsf-fieldset wsf-data-grid" data-object="' + this.esc_attr(object) + '" data-id="' + this.esc_attr(object_id) + '" data-meta-key="' + this.esc_attr(meta_key) + '"></fieldset>';
							inits.push('data-grid');
							break;

						// Field select
						case 'field_select' :

							var sidebar_html_field = '<div class="wsf-field-selector"></div>';
							inits.push('field-select');
							break;

						case 'section_select' :

							var sidebar_html_field = '<div class="wsf-section-selector"></div>';
							inits.push('section-select');
							break;

						// Form history
						case 'form_history' :

							var sidebar_html_field = '';
							inits.push('form-history');
							break;

						// Form embed — shortcode click to copy
						case 'form_embed' :

							var shortcode_text = '[' + ws_form_settings.shortcode + ' id="' + object_id + '"]';
							var sidebar_html_field = sidebar_html_label + '<div class="wsf-sidebar-embed-shortcode"><code class="wsf-sidebar-embed-shortcode-code" data-action="wsf-clipboard"' + this.esc_attr_tooltip(this.language('clipboard'), 'bottom-center') + ' tabindex="0" role="button">' + this.esc_html(shortcode_text) + '</code>';

							if(typeof meta_key_config.kb_url !== 'undefined') {

								var form_embed_kb_url = this.get_plugin_website_url(meta_key_config.kb_url, 'sidebar_embed');
								sidebar_html_field += '<a class="wsf-kb-url" href="' + this.esc_url(form_embed_kb_url) + '" target="_blank"' + this.esc_attr_tooltip(this.language('field_kb_url'), 'top-right') + ' tabindex="-1">' + this.svg('question-circle') + '</a>';
							}

							sidebar_html_field += '</div>';

							inits.push('clipboard');
							break;

						// Knowledge Base
						case 'knowledgebase' :

							var sidebar_html_field = '';
							break;

						// Contact
						case 'contact' :

							var sidebar_html_field = '';
							inits.push('contact');
							break;

						// Repeater
						case 'repeater' :

							var sidebar_html_field = meta_key_options_html + sidebar_html_label + '<div id="wsf_' + this.esc_attr(meta_key) + '" class="wsf-repeater" data-object="' + this.esc_attr(object) + '" data-id="' + this.esc_attr(object_id) + '" data-meta-key="' + this.esc_attr(meta_key) + '" data-meta-key-type="' + this.esc_attr(meta_key_type) + '"></div>' + sidebar_html_help;
							inits.push('repeater');
							break;

						// Buttons (e.g. page builders grid)
						case 'buttons' :

							var buttons = (typeof meta_key_config.buttons !== 'undefined') ? meta_key_config.buttons : [];
							var buttons_utm_medium = (typeof meta_key_config.utm_medium !== 'undefined') ? meta_key_config.utm_medium : 'sidebar';
							var buttons_columns = (typeof meta_key_config.columns !== 'undefined') ? parseInt(meta_key_config.columns, 10) : 2;
							var buttons_columns_max = (typeof meta_key_config.columns_max !== 'undefined') ? parseInt(meta_key_config.columns_max, 10) : buttons_columns;
							var buttons_columns_responsive = (typeof meta_key_config.columns_responsive !== 'undefined') ? meta_key_config.columns_responsive : (buttons_columns_max > buttons_columns);
							var buttons_html = '';

							if(isNaN(buttons_columns) || (buttons_columns < 1)) { buttons_columns = 1; }
							if(isNaN(buttons_columns_max) || (buttons_columns_max < buttons_columns)) { buttons_columns_max = buttons_columns; }
							buttons_columns_responsive = !!buttons_columns_responsive && (buttons_columns_max > buttons_columns);

							for(var button_index in buttons) {

								if(!buttons.hasOwnProperty(button_index)) { continue; }

								var button = buttons[button_index];
								if(
									(typeof button.label === 'undefined') ||
									(typeof button.kb_url === 'undefined')
								) {
									continue;
								}

								var button_url = this.get_plugin_website_url(button.kb_url, buttons_utm_medium);
								buttons_html += '<a class="wsf-sidebar-buttons-button" href="' + this.esc_url(button_url) + '" target="_blank" rel="noopener noreferrer"><span class="wsf-sidebar-buttons-button-label">' + this.esc_html(button.label) + '</span></a>';
							}

							var buttons_class = 'wsf-sidebar-buttons' + (buttons_columns_responsive ? ' wsf-sidebar-buttons-responsive' : '');
							var buttons_style = '--wsf-sidebar-buttons-columns: ' + buttons_columns + ';';
							if(buttons_columns_responsive) {

								buttons_style += ' --wsf-sidebar-buttons-columns-max: ' + buttons_columns_max + ';';
							}

							var sidebar_html_field = sidebar_html_label + '<div id="wsf_' + this.esc_attr(meta_key) + '" class="' + this.esc_attr(buttons_class) + '" style="' + this.esc_attr(buttons_style) + '">';
							if(buttons_html !== '') {

								sidebar_html_field += '<div class="wsf-sidebar-buttons-grid">' + buttons_html + '</div>';
							}

							if(
								(typeof meta_key_config.buttons_more !== 'undefined') &&
								(typeof meta_key_config.buttons_more.label !== 'undefined') &&
								(typeof meta_key_config.buttons_more.kb_url !== 'undefined')
							) {

								var buttons_more_url = this.get_plugin_website_url(meta_key_config.buttons_more.kb_url, buttons_utm_medium);
								sidebar_html_field += '<p class="wsf-sidebar-buttons-more"><a href="' + this.esc_url(buttons_more_url) + '" target="_blank" rel="noopener noreferrer">' + this.esc_html(meta_key_config.buttons_more.label) + '</a></p>';
							}

							sidebar_html_field += '</div>';
							break;

						// Button
						case 'button' :

							// Map legacy wsf-button-* classes to core WP button classes (same as footer)
							var button_field_class = String(class_field)
								.replace(/\bwsf-button-primary\b/g, 'button-primary')
								.replace(/\bwsf-button-small\b/g, '')
								.replace(/\bwsf-button\b(?!-)/g, '')
								.replace(/\s+/g, ' ');
							var sidebar_html_field = '<button type="button" class="button wsf-sidebar-button-full' + this.esc_attr(button_field_class) + '" id="wsf_' + this.esc_attr(meta_key) + '" data-object="' + this.esc_attr(object) + '" data-id="' + this.esc_attr(object_id) + '" data-meta-key="' + this.esc_attr(meta_key) + '" data-meta-key-type="' + this.esc_attr(meta_key_type) + '">' + this.esc_html(meta_key_label) + '</button>';
							break;

						// Button URL - Links to external or admin pages (mask_parse replaces #form_id when object is form)
						case 'button_url' :

							var button_url_href = (typeof meta_key_config.url !== 'undefined') ? meta_key_config.url : '';
							if(
								(object === 'form') &&
								(typeof this.form_id !== 'undefined') &&
								this.form_id
							) {
								button_url_href = this.mask_parse(button_url_href, { 'form_id' : String(parseInt(this.form_id, 10)) });
							}
							var button_url_target = (typeof meta_key_config.target !== 'undefined') ? meta_key_config.target : '_blank';
							var button_url_rel = (button_url_target === '_blank') ? ' rel="noopener noreferrer"' : '';
							// Map legacy wsf-button-* classes to core WP button classes (same as footer)
							var button_url_field_class = String(class_field)
								.replace(/\bwsf-button-primary\b/g, 'button-primary')
								.replace(/\bwsf-button-small\b/g, '')
								.replace(/\bwsf-button\b(?!-)/g, '')
								.replace(/\s+/g, ' ');
							var sidebar_html_field = '<a class="button wsf-sidebar-button-full' + this.esc_attr(button_url_field_class) + '" id="wsf_' + this.esc_attr(meta_key) + '" data-object="' + this.esc_attr(object) + '" data-id="' + this.esc_attr(object_id) + '" data-meta-key="' + this.esc_attr(meta_key) + '" data-meta-key-type="' + this.esc_attr(meta_key_type) + '" href="' + this.esc_url(button_url_href) + '"' + (button_url_target ? (' target="' + this.esc_attr(button_url_target) + '"') : '') + button_url_rel + '>' + this.esc_html(meta_key_label) + '</a>';
							break;

						// Image
						case 'image' :

							var sidebar_html_field = meta_key_options_html + sidebar_html_label + '<div class="wsf-field-inline"><input type="text"' + field_attributes + ' value="' + this.esc_attr(meta_value) + '"' + ' />';
							sidebar_html_field += '<button type="button" class="button button-primary" data-for="wsf_' + this.esc_attr(meta_key) + '">' + this.language('sidebar_button_image') + '</button></div>' + sidebar_html_help;
							inits.push('image');
							break;

						// Media
						case 'media' :

							// Get media filename
							if(meta_value !== '') {

								try {

									var media = JSON.parse(meta_value);

								} catch(e) {

									var media = {id: 0, filename: ''};
								}

								var media_filename = typeof media.filename ? media.filename : '';

							} else {

								var media_filename = '';
							}

							var sidebar_html_field = meta_key_options_html + sidebar_html_label + '<div class="wsf-field-inline"><input type="text" class="wsf-field wsf-field-small" value="' + this.esc_attr(media_filename) + '" readonly /><input type="hidden"' + field_attributes + ' value="' + this.esc_attr(meta_value) + '"' + ' />';
							sidebar_html_field += '<button type="button" class="button" data-for="wsf_' + meta_key + '">' + this.language('sidebar_button_media') + '</button></div>' + sidebar_html_help;
							inits.push('media');
							break;

						// HTML
						case 'html' :

							var html = (typeof meta_key_config.html !== 'undefined') ? meta_key_config.html : '';
							var sidebar_html_field = '<div class="wsf-sidebar-html"' + field_attributes + '>' + html + '</div>';
							break;

						// Note
						case 'note' :

							var note_class_array = ['wsf-sidebar-note'];

							var note_type = (typeof meta_key_config.note_type !== 'undefined') ? meta_key_config.note_type : '';

							switch(note_type) {

								case 'information' :

									note_class_array.push('wsf-sidebar-note-information'); 

									break;

								case 'warning' :

									note_class_array.push('wsf-sidebar-note-warning'); 

									break;
							}

							var html = (typeof meta_key_config.html !== 'undefined') ? meta_key_config.html : '';
							var sidebar_html_field = '<div class="' + note_class_array.join(' ') + '"' + field_attributes + '>' + html + '</div>';

							break;

						// Hidden
						case 'hidden' :

							var sidebar_html_field = '<input type="hidden"' + field_attributes + ' value="' + this.esc_attr(meta_value) + '"' + ' />';
							break;

						// Default (Text)
						default :

							var sidebar_html_field = meta_key_options_html + sidebar_html_label + '<input type="text"' + field_attributes + ' value="' + this.esc_attr(meta_value) + '"' + ' />' + sidebar_html_help;
					}

					// Indent HTML
					var indent_html = (typeof meta_key_config.indent !== 'undefined') ? ' wsf-field-indent' : '';

					// Add fieldset field HTML
					var field_wrapper = (typeof meta_key_config.field_wrapper !== 'undefined') ? meta_key_config.field_wrapper : true;
					if(render_field_wrappers && field_wrapper) {

						var class_wrapper = (typeof meta_key_config.class_wrapper !== 'undefined') ? ' ' + meta_key_config.class_wrapper : '';

						sidebar_html += '<div class="wsf-field-wrapper' + class_wrapper + indent_html + '">' + sidebar_html_field + "</div>\n";

					} else {

						sidebar_html += sidebar_html_field + "\n";
					}
				}
			}

			// Render child fieldset
			if(typeof fieldset.fieldsets !== 'undefined') {

				var sidebar_return = this.sidebar_html(object, object_id, object_data, fieldset, repeater, render_wrappers, render_field_wrappers, render_label, buttons, (depth + 1), inits, datetime_type);
				sidebar_html += sidebar_return.html;
				inits = inits.concat(sidebar_return.inits);
			}

			sidebar_html += render_wrappers ? '</fieldset>' : '';

			if((depth == 1) && !repeater) {

				sidebar_html += '</div>';

				sidebar_html += this.comment_html(this.language('group') + ' - ' + fieldset.label, true);
			}

			fieldset_index++;
		}

		var sidebar_html_buttons = (buttons !== false) ? this.sidebar_buttons_html(buttons) : '';

		return {'html_tabs': sidebar_html_tabs, 'html': sidebar_html, 'html_buttons': sidebar_html_buttons, 'inits': inits};
	}

	// Sidebar - Options - Mappable Fields
	$.WS_Form.prototype.options_fields = function(fields_filter_mappable) {

		var options = [];

		for(var group_index in this.form.groups) {

			if(!this.form.groups.hasOwnProperty(group_index)) { continue; }

			var group = this.form.groups[group_index];

			options.push({'value': 'group-' + group.id, 'text': group.label + ' (' + this.language('id') + ': ' + group.id + ')', 'type': 'group', 'disabled': true, 'disabled_always': true});

			var sections = group.sections;

			for(var section_index in sections) {

				if(!sections.hasOwnProperty(section_index)) { continue; }

				var section = sections[section_index];

				options.push({'value': 'section-' + section.id, 'text': '- ' + section.label + ' (' + this.language('id') + ': ' + section.id + ')', 'type': 'section', 'disabled': true, 'disabled_always': true});

				var fields = section.fields;

				for(var field_index in fields) {

					if(!fields.hasOwnProperty(field_index)) { continue; }

					var field = fields[field_index];

					var field_type_config = $.WS_Form.field_type_cache[field.type];

					if(fields_filter_mappable) {

						var mappable = (typeof field_type_config.mappable) ? field_type_config.mappable : false;
						if(!mappable) { continue; }
					}

					options.push({'value': field.id, 'text': '-- ' + field.label + ' (' + this.language('id') + ': ' + field.id + ')', 'type': field.type});
				}
			}
		}

		return options;
	}

	// Sidebar - Options - Data Sources
	$.WS_Form.prototype.options_data_sources = function() {

		var options = [];

		for(var data_source_id in $.WS_Form.data_sources) {

			if(!$.WS_Form.data_sources.hasOwnProperty(data_source_id)) { continue; }

			var data_source = $.WS_Form.data_sources[data_source_id];
			if(typeof data_source.label === 'undefined') { continue; }

			options.push({'value': data_source_id, 'text': data_source.label});
		}

		return options;
	}

	// Sidebar - Clear caches (Done each time a sidebar is rendered)
	$.WS_Form.prototype.sidebar_cache_clear = function(obj) {

		// Reset object meta cache (Used later to recall the meta keys that need saving)
		this.object_meta_cache = [];

		// Reset sidebar_conditions
		this.sidebar_conditions = [];
		obj.removeAttr('data-sidebar-conditions-init');

		// Clear options cache
		this.meta_key_options_cache = [];
	}

	// Sidebar - Set up input that need to match datetime type selected
	$.WS_Form.prototype.sidebar_buttons_html = function(buttons, kb_url) {

		if((typeof buttons === 'undefined') || (buttons === true)) { buttons = [

				{'class': 'button-primary', 'action': 'wsf-sidebar-save-close', 'label': this.language('save_and_close')},
				{'class': 'button-primary', 'action': 'wsf-sidebar-save', 'label': this.language('save')},
				{'class': '', 'action': 'wsf-sidebar-cancel', 'label': this.language('cancel')},
			];
		}

		if(buttons === false) { return ''; }
		if(typeof kb_url === 'undefined') { kb_url = false; }

		var return_html = '<div class="wsf-sidebar-footer">';

		// Buttons
		return_html += '<ul class="wsf-list-inline">';

		for(var button_index in buttons) {

			if(!buttons.hasOwnProperty(button_index)) { continue; }

			var button = buttons[button_index];

			if(typeof button.class === 'undefined') { button.class = ''; }
			if(typeof button.action === 'undefined') { continue; }
			if(typeof button.label === 'undefined') { continue; }
			if(typeof button.disabled === 'undefined') { button.disabled = false; }
			if(typeof button.right === 'undefined') { button.right = false; }

			// Map legacy wsf-button-* classes to core WP button classes
			// Keep wsf-button-danger / warning / success (negative lookahead avoids stripping those)
			var button_class = String(button.class)
				.replace(/\bwsf-button-primary\b/g, 'button-primary')
				.replace(/\bwsf-button-small\b/g, '')
				.replace(/\bwsf-button\b(?!-)/g, '')
				.replace(/\s+/g, ' ')
				.trim();

			return_html += '<li' + (button.right ? ' class="wsf-button-right"' : '') + '><button type="button" class="button' + ((button_class != '') ? ' ' + this.esc_attr(button_class) : '') + '" data-action="' + this.esc_attr(button.action) + '"' + ((button.id !== undefined) ? ' data-id="' + this.esc_attr(button.id) + '"' : '') + (button.disabled ? ' disabled' : '') + '>' + button.label + '</button></li>';
		}

		// Knowledge base help (right side of footer)
		if(kb_url) {

			var kb_href = this.get_plugin_website_url(kb_url, 'sidebar');
			return_html += '<li class="wsf-sidebar-footer-help"><a class="wsf-kb-url" href="' + this.esc_url(kb_href) + '" target="_blank"' + this.esc_attr_tooltip(this.language('field_kb_url'), 'top-right') + ' tabindex="-1">' + this.svg('question-circle') + '</a></li>';
		}

		return_html += '</ul>';
		return_html += '</div>';

		return return_html;
	}

	// Sidebar - Init
	$.WS_Form.prototype.sidebar_inits = function(inits, obj_sidebar_outer, obj_sidebar_inner, object_data) {

		if(typeof inits !== 'object') { inits = []; }
		if(!inits.length) { return; }
		if(typeof obj_sidebar_inner === 'undefined') { obj_sidebar_inner = obj_sidebar_outer; }
		if(typeof object_data === 'undefined') { object_data = []; }

		// Initialize tabs
		if(inits.indexOf('tabs') != -1) {

			this.sidebar_tabs_init(obj_sidebar_outer, obj_sidebar_inner);
		}

		// Initialize TinyMCE
		if(inits.indexOf('text-editor') != -1) {

			this.sidebar_tinymce_init(obj_sidebar_inner);
		}

		// Initialize HTML editors
		if(inits.indexOf('html-editor') != -1) {

			this.sidebar_html_editor_init(obj_sidebar_inner);
		}

		// Initialize repeaters
		if(inits.indexOf('repeater') != -1) {

			this.sidebar_repeater_init(obj_sidebar_inner);
		}

		// Initialize data grids
		if(inits.indexOf('data-grid') != -1) {

			this.sidebar_data_grids_init(obj_sidebar_outer);
		}

		// Initialize field selector
		if(inits.indexOf('field-select') != -1) {

			this.sidebar_field_select_init(obj_sidebar_outer);
		}

		// Initialize section selector
		if(inits.indexOf('section-select') != -1) {

			this.sidebar_section_select_init(obj_sidebar_outer);
		}

		// Initialize form history
		if(inits.indexOf('form-history') != -1) {

			this.sidebar_form_history_init();
		}

		// Initialize clipboard
		if(inits.indexOf('clipboard') != -1) {

			this.clipboard(obj_sidebar_outer, 'shortcode_copied');
		}

		// Initialize breakpoint sizes
		if(inits.indexOf('breakpoint-sizes') != -1) {

			this.sidebar_breakpoint_sizes(obj_sidebar_outer);
		}

		// Initialize orientation breakpoint sizes
		if(inits.indexOf('orientation-breakpoint-sizes') != -1) {

			this.sidebar_orientation_breakpoint_sizes(obj_sidebar_outer);
		}

		// Initialize select2
		if(inits.indexOf('select2') != -1) {

			this.sidebar_select2(obj_sidebar_outer);
		}

		// Initialize select2 AJAX
		if(inits.indexOf('select2-ajax') != -1) {

			this.sidebar_select2_ajax(obj_sidebar_outer);
		}

		// Initialize default value range slider
		if((inits.indexOf('range') != -1)) {

			this.sidebar_range_init(obj_sidebar_inner);
		}

		// Initialize number min/max/step clamp
		if(inits.indexOf('number') != -1) {

			this.sidebar_number_init(obj_sidebar_inner);
		}

		// Initialize sidebar placeholders
		if(inits.indexOf('placeholders') != -1) {

			this.sidebar_placeholders_init(obj_sidebar_outer);
		}
		// Initialize calc
		if(inits.indexOf('calc') != -1) {

			this.sidebar_calc(obj_sidebar_outer);
		}

		// Initialize sidebar select lists
		if(inits.indexOf('select-list') != -1) {

			this.sidebar_select_list(obj_sidebar_outer);
		}

		// Initialize sidebar variable helper
		if(inits.indexOf('variable-helper') != -1) {

			this.sidebar_variable_helper(obj_sidebar_outer);
		}


		// Initialize sidebar knowledgebase
		if(inits.indexOf('knowledgebase') != -1) {

			this.sidebar_knowledgebase(obj_sidebar_outer, obj_sidebar_inner);
		}

		// Initialize required setting event handler
		if(inits.indexOf('required-setting') != -1) {

			this.sidebar_required_setting(object_data, obj_sidebar_outer, obj_sidebar_inner);
		}

		// Initialize image selector
		if(inits.indexOf('image') != -1) {

			this.sidebar_image(obj_sidebar_inner);
		}

		// Initialize media selector
		if(inits.indexOf('media') != -1) {

			this.sidebar_media(obj_sidebar_inner);
		}

		// Column toggle
		if(inits.indexOf('column-toggle') != -1) {

			this.sidebar_column_toggle(obj_sidebar_inner);
		}

		// Initialize options populated by action methods
		if(inits.indexOf('options-action') != -1) {

			// Initialize sidebar conditions
			if(inits.indexOf('conditions') != -1) {

				this.sidebar_conditions_init(obj_sidebar_outer);
			}

			this.sidebar_option_action_init(obj_sidebar_inner, function() {

				// Only run these inits after API requests have all finished

				// Initialize options populated by action methods
				if(inits.indexOf('options-action-reload') != -1) {

					$.WS_Form.this.sidebar_api_reload_init(obj_sidebar_inner);
				}

				// Initialize repeaters
				if(inits.indexOf('repeater') != -1) {

					$.WS_Form.this.sidebar_repeater_init(obj_sidebar_inner);
				}

				// Initial run of conditional logic
				$.WS_Form.this.sidebar_condition_process(obj_sidebar_outer, obj_sidebar_outer, true);
			});

		} else {

			// Initialize sidebar conditions
			if(inits.indexOf('conditions') != -1) {

				$.WS_Form.this.sidebar_conditions_init(obj_sidebar_outer);
			}
		}
	}

	// Sidebar - Title - Init
	$.WS_Form.prototype.sidebar_title_init = function(object, object_id, object_meta, obj_outer) {

		var sidebar_type_html = '';

		switch(object) {

			case 'form' :

				var sidebar_label = this.language('sidebar_title_' + object);
				var sidebar_icon = this.svg(object);
				var sidebar_compatibility_html = '';

				// Knowledge base help lives in the footer
				var sidebar_kb_html = '';
				var sidebar_field_id_html = '';

				break;

			case 'group' :

				var sidebar_label = this.language('sidebar_title_' + object);
				var sidebar_icon = this.svg(object);
				var sidebar_compatibility_html = '';

				// Knowledge base URL
				var kb_url = this.get_plugin_website_url('/knowledgebase/tabs/', 'sidebar');
				var sidebar_kb_html = '<a class="wsf-kb-url" href="' + this.esc_url(kb_url) + '" target="_blank"' + this.esc_attr_tooltip(this.language('field_kb_url'), 'bottom-right') + ' tabindex="-1">' + this.svg('question-circle') + '</a>';

				// Build ID html
				var sidebar_field_id_html = '<code>' + this.language('id') + ': ' + object_id + '</code>';

				break;

			case 'section' :

				var sidebar_label = this.language('sidebar_title_' + object);
				var sidebar_icon = this.svg(object);
				var sidebar_compatibility_html = '';

				// Knowledge base URL
				var kb_url = this.get_plugin_website_url('/knowledgebase/sections/', 'sidebar');
				var sidebar_kb_html = '<a class="wsf-kb-url" href="' + this.esc_url(kb_url) + '" target="_blank"' + this.esc_attr_tooltip(this.language('field_kb_url'), 'bottom-right') + ' tabindex="-1">' + this.svg('question-circle') + '</a>';

				// Build ID html
				var sidebar_field_id_html = '<code>' + this.language('id') + ': ' + object_id + '</code>';

				break;

			case 'field' :

				var sidebar_label = object_meta.label;	// Function sidebar_title esc_html label
				var sidebar_icon = (typeof object_meta.icon !== 'undefined' ? (object_meta.icon) : '');

				// Build knowledge base HTML
				if((typeof object_meta.kb_url !== 'undefined')) {

					var kb_url = this.get_plugin_website_url(object_meta.kb_url, 'sidebar');
					var sidebar_kb_html = '<a class="wsf-kb-url" href="' + this.esc_url(kb_url) + '" target="_blank"' + this.esc_attr_tooltip(this.language('field_kb_url'), 'bottom-right') + ' tabindex="-1">' + this.svg('question-circle') + '</a>';
				}

				// Build compatibility icon HTML
				if((typeof object_meta.compatibility_url !== 'undefined') && $.WS_Form.settings_plugin.helper_compatibility) {

					var sidebar_compatibility_html = '<a class="wsf-compatibility" href="' + this.esc_url(object_meta.compatibility_url) + '" target="_blank"' + this.esc_attr_tooltip(this.language('field_compatibility'), 'bottom-right') +  ' tabindex="-1">' + this.svg('markup-circle') + '</a>';
				}

				// Build ID html
				var object_meta_admin_hide_id = (typeof object_meta.admin_hide_id !== 'undefined') ? object_meta.admin_hide_id : false;
				var sidebar_field_id_html = object_meta_admin_hide_id ? '' : ('<code data-action="wsf-clipboard"' + this.esc_attr_tooltip(this.language('clipboard'), 'left') + '>#field(' + this.esc_html(object_id) + ')</code>');

				var field_type = (this.object_data_scratch && this.object_data_scratch.type) ? this.object_data_scratch.type : '';
				var field_type_targets = this.field_type_targets(field_type);

				if(field_type_targets.length) {

					sidebar_type_html = this.field_type_button_html(object_id, field_type, object_meta, field_type_targets);
				}

				break;

			default :

				var sidebar_label = this.language('sidebar_title_' + object);
				var sidebar_icon = this.svg(object);
				var sidebar_compatibility_html = '';
				var sidebar_field_id_html = '';
		}

		var sidebar_expand = true;
		if((object === 'form') && $('#wsf-sidebars').hasClass('wsf-sidebars-rail')) {

			sidebar_expand = false;
		}

		this.field_type_menu_close();

		obj_outer.html(this.sidebar_title(sidebar_icon, sidebar_label, sidebar_compatibility_html, sidebar_kb_html, sidebar_field_id_html, sidebar_expand, '', undefined, sidebar_type_html));

		this.field_type_menu_init(obj_outer);

		this.sidebar_expand_contract_init();

		// Form shortcode vs #field() / other variables
		this.clipboard(obj_outer, (object === 'form') ? 'shortcode_copied' : 'var_copied');
	}

	// Sidebar - Label - Init
	$.WS_Form.prototype.sidebar_label_init = function(object_meta, obj, object, obj_outer, obj_inner) {

		// Label keyup event
		$('[data-meta-key="label"]', obj_inner).on('input', function() {

			// Check scratch data exists
			if($.WS_Form.this.object_data_scratch === false) { return false; }

			// Get field_label value
			var object_label = $(this).val();
			object_label = object_label.trim();
			switch(object) {

				case 'field' :

					var label_default = object_meta.label_default;
					break;

				default :

					var label_default = $.WS_Form.this.get_label_default(object);
			}
			$.WS_Form.this.object_data_scratch.label = ((object_label == '') ? label_default : object_label);

			switch(object) {

				case 'form' :

					// Change form label
					$('[data-action="wsf-form-label"]').val($.WS_Form.this.object_data_scratch.label);
					$.WS_Form.this.form_label_id_position();
					break;

				case 'group' :

					// Change tab label
					var group_id = obj.attr('data-id');
					$('.wsf-group-tab[data-id="' + $.WS_Form.this.esc_selector(group_id) + '"] a input').val($.WS_Form.this.object_data_scratch.label).trigger('change');

					break;

				case 'section' :

					// Render section (Simulate using new object data)
					var section_id = obj.attr('data-id');
					var section_label = $('.wsf-section[data-id="' + $.WS_Form.this.esc_selector(section_id) + '"] .wsf-section-label input');
					section_label.val($.WS_Form.this.object_data_scratch.label);
					$.WS_Form.this.input_auto_size_process(section_label, 'wsf-canvas-label-input-dummy', 8);

					// Render placeholders
					$.WS_Form.this.sidebar_placeholders_init(obj_outer);

					break;

				case 'field' :

					// Render field (Simulate using new object data)
					$.WS_Form.this.field_render(obj, $.WS_Form.this.object_data_scratch);

					// Render placeholders
					$.WS_Form.this.sidebar_placeholders_init(obj_outer);

					break;
			}
		});
	}


	// Sidebar - Change Event - Init
	$.WS_Form.prototype.sidebar_change_event_init = function(obj, object, obj_inner) {

		$('[data-change-event]', obj_inner).each(function() {

			var change_event = $(this).attr('data-change-event');

			$(this).on(change_event, function() {

				var change_action = $(this).attr('data-change-action');

				// Update field data
				var object_id = obj.attr('data-id');
				var meta_key = $(this).attr('data-meta-key');

				$.WS_Form.this.object_data_update_by_meta_key(object, $.WS_Form.this.object_data_scratch, meta_key);

				// Meta key specific
				switch(meta_key) {

					case 'recaptcha_recaptcha_type' :
					case 'hcaptcha_type' :

						// If reCAPTCHA or hCaptcha is set to invisible, reset breakpoints to full width
						if($(this).val() == 'invisible') {

							// Remove old classes
							$.WS_Form.this.column_classes_render(obj, $.WS_Form.this.object_data_scratch, false);

							// Reset
							$.WS_Form.this.breakpoint_reset_process($.WS_Form.this.object_data_scratch);

							// Add new classes
							$.WS_Form.this.column_classes_render(obj, $.WS_Form.this.object_data_scratch);
						}
						break;
				}

				// Object specific
				switch(object) {

					case 'group' :

						// Render group tab icons
						var object_data_old = $.extend(true, {}, $.WS_Form.this.group_data_cache[object_id]); // Deep clone
						$.WS_Form.this.group_data_cache[object_id] = $.WS_Form.this.object_data_scratch;
						$.WS_Form.this.group_render(obj);
						obj.addClass('wsf-editing');
						$.WS_Form.this.group_data_cache[object_id] = object_data_old;
						break;

					case 'section' :

						// Render section
						var object_data_old = $.extend(true, {}, $.WS_Form.this.section_data_cache[object_id]); // Deep clone
						$.WS_Form.this.section_data_cache[object_id] = $.WS_Form.this.object_data_scratch;
						$.WS_Form.this.section_render(obj);
						obj.addClass('wsf-editing');
						$.WS_Form.this.section_data_cache[object_id] = object_data_old;
						break;

					case 'field' :

						// Render field
						var object_data_old = $.extend(true, {}, $.WS_Form.this.field_data_cache[object_id]); // Deep clone
						$.WS_Form.this.field_data_cache[object_id] = $.WS_Form.this.object_data_scratch;
						$.WS_Form.this.field_render(obj);
						obj.addClass('wsf-editing');
						$.WS_Form.this.field_data_cache[object_id] = object_data_old;
						break;
				}

				switch(change_action) {

					// Rebuilds sidebar HTML; active tab resets
					case 'reload' :

						$.WS_Form.this.object_save(obj, false);
						obj.removeClass('wsf-editing');
						$.WS_Form.this.object_edit(obj, true);
						break;

					// Persists without rebuilding sidebar (keeps active tab)
					case 'save' :

						$.WS_Form.this.object_save(obj);

						var object_type_save = $.WS_Form.this.get_object_type(obj);
						var obj_sidebar_outer_save = $('#wsf-sidebar-' + object_type_save);
						if(obj_sidebar_outer_save.length) {

							$.WS_Form.this.sidebar_condition_process(obj_sidebar_outer_save, obj_sidebar_outer_save, false);
						}
						break;
				}
			});
		});
	}

	// Sidebar - Image
	$.WS_Form.prototype.sidebar_image = function(obj_sidebar_inner) {

		var file_frame;
		var sidebar_image_wrapper;

		$('input[data-meta-key-type="image"]', obj_sidebar_inner).each(function() {

			// Get wrapper
			sidebar_image_wrapper = $(this).closest('.wsf-field-inline')

			// Find button
			var sidebar_image_button = $('button', sidebar_image_wrapper);

			sidebar_image_button.on('click', function() {

				// Get wrapper
				sidebar_image_wrapper = $(this).closest('.wsf-field-inline')

				// If the media frame already exists, reopen it.
				if(file_frame) {

					// Open frame
					file_frame.open();
					return;
				}

				// Create the media frame.
				file_frame = wp.media.frames.file_frame = wp.media({

					title: 'Select image',
					button: {
						text: 'Use this image',
					},
					multiple: false
				});

				// When an image is selected, run a callback.
				file_frame.on('select', function() {

					// We set multiple to false so only get one image from the uploader
					var attachment = file_frame.state().get('selection').first().toJSON();

					$('input', sidebar_image_wrapper).val(attachment.url);
				});

				// Finally, open the modal
				file_frame.open();
			});
		});
	}

	// Sidebar - Media
	$.WS_Form.prototype.sidebar_media = function(obj_sidebar_inner) {

		var file_frame;
		var sidebar_media_wrapper;

		$('input[data-meta-key-type="media"]', obj_sidebar_inner).each(function() {

			var field_id = $(this).attr('id');

			// Get wrapper
			sidebar_media_wrapper = $(this).closest('.wsf-field-inline')

			// Find button
			var sidebar_media_button = $('button', sidebar_media_wrapper);

			sidebar_media_button.on('click', function() {

				// Get wrapper
				sidebar_media_wrapper = $(this).closest('.wsf-field-inline')

				// If the media frame already exists, reopen it.
				if(file_frame) {

					// Open frame
					file_frame.open();
					return;
				}

				// Create the media frame.
				file_frame = wp.media.frames.file_frame = wp.media({

					title: 'Select media',
					button: {
						text: 'Use this media',
					},
					multiple: false,
				});

				// When a media is selected, run a callback.
				file_frame.on('select', function() {

					// We set multiple to false so only get one media from the uploader
					var attachment = file_frame.state().get('selection').first().toJSON();
					var value = JSON.stringify({id: attachment.id, filename: attachment.filename});

					$('input[type="hidden"]', sidebar_media_wrapper).val(value);
					$('input[type="text"]', sidebar_media_wrapper).val(attachment.filename);
				});

				// Finally, open the modal
				file_frame.open();
			});
		});
	}

	// Sidebar - Column toggle
	$.WS_Form.prototype.sidebar_column_toggle = function(obj_sidebar_inner) {

		if(!obj_sidebar_inner.hasClass('wsf-sidebar')) { obj_sidebar_inner = obj_sidebar_inner.closest('.wsf-sidebar'); }

		var ws_this = this;

		$('input[data-column-toggle-meta-key]', obj_sidebar_inner).each(function() {

			ws_this.sidebar_column_toggle_process($(this), obj_sidebar_inner);

			if(!$(this).attr('data-column-toggle-meta-key-init')) {

				$(this).on('change', function() { ws_this.sidebar_column_toggle_process($(this), obj_sidebar_inner); }).attr('data-column-toggle-meta-key-init', '');
			}
		});
	}

	// Sidebar - Column toggle
	$.WS_Form.prototype.sidebar_column_toggle_process = function(obj, obj_sidebar_inner) {

		var meta_key = obj.attr('data-column-toggle-meta-key');
		var meta_key_wrapper = $('[data-meta-key="' + this.esc_selector(meta_key) + '"]', obj_sidebar_inner);
		var column_id = obj.attr('data-column-toggle-column-id');
		var cells = $('[data-id="' + this.esc_selector(column_id) + '"]', meta_key_wrapper);

		if(obj.is(':checked')) {

			cells.css({'display':'table-cell'});

		} else {

			cells.hide();
		}
	}

	// Sidebar - Title - Init
	$.WS_Form.prototype.sidebar_required_setting = function(object_data, obj_sidebar_inner) {

		$('[data-required-setting]', obj_sidebar_inner).on('change input', function() {

			$.WS_Form.this.sidebar_required_setting_process(object_data, obj_sidebar_inner);
		});

		// Initial run
		$.WS_Form.this.sidebar_required_setting_process(object_data, obj_sidebar_inner);
	}

	$.WS_Form.prototype.sidebar_required_setting_process = function(object_data, obj_sidebar_outer, obj_sidebar_inner) {

		$('[data-required-setting]', obj_sidebar_inner).each(function() {

			var require_setting_icon = $('.wsf-required-setting', $(this).closest('.wsf-field-wrapper'));

			if($(this).val() == '') {

				$(this).addClass('wsf-error');
				require_setting_icon.show();

			} else {

				$(this).removeClass('wsf-error');
				require_setting_icon.hide();
			}
		})
	}

	// Sidebar - Knowledge Base
	$.WS_Form.prototype.sidebar_knowledgebase = function(obj_sidebar_outer, obj_sidebar_inner) {

		var knowledgebase_obj = $('#wsf-form-knowledgebase .wsf-fieldset', obj_sidebar_inner);

		// If data is already loaded, no need to make further requests to server
		if(knowledgebase_obj.attr('data-loaded')) { return true; }

		// Query vars
		var query_vars = 'l=' + encodeURIComponent(ws_form_settings.locale_user) + '&e=' + encodeURIComponent(ws_form_settings.edition) + '&v=' + encodeURIComponent(ws_form_settings.version);

		// Search
		var sidebar_knowledgebase_html = '<div class="wsf-field-wrapper">';

		sidebar_knowledgebase_html += '<div class="wsf-field-inline">';
		sidebar_knowledgebase_html += '<input type="text" id="wsf-kb-search-keyword" class="wsf-field" value="" placeholder="' + this.esc_attr(this.language('knowledgebase_search_placeholder')) + '" aria-label="' + this.esc_attr(this.language('knowledgebase_search_placeholder')) + '" />';
		sidebar_knowledgebase_html += '<button type="button" class="wsf-button wsf-button-primary" data-action="wsf-kb-search">' + this.language('knowledgebase_search_button') + '</button>';
		sidebar_knowledgebase_html += '</div>';

		sidebar_knowledgebase_html += '</div>';

		// View all
		sidebar_knowledgebase_html += '<div class="wsf-field-wrapper">';
		sidebar_knowledgebase_html += '<p><a href="https://wsform.com/knowledgebase/" target="_blank">' + this.language('knowledgebase_view_all') + '</a></p>';
		sidebar_knowledgebase_html += '</div>';

		// Content
		sidebar_knowledgebase_html += '<div class="wsf-field-wrapper">';
		sidebar_knowledgebase_html += '<div id="wsf-kb-content"></div>';
		sidebar_knowledgebase_html += '</div>';

		// Icons CSS
		sidebar_knowledgebase_html += '<link rel="stylesheet" href="https://cdn.wsform.com/plugin-support/css/icons.css?' + query_vars + '">';

		knowledgebase_obj.html(sidebar_knowledgebase_html); 

		// Request knowledge base content and pass across WS Form variables only just so we know what knowledge base content to provide
		$.get(

			'https://wsform.com/plugin-support/knowledgebase_content.php?' + query_vars,
			function( data ) {

				$('#wsf-kb-content').html(data);
				knowledgebase_obj.attr('data-loaded', 'true');
			}
		);

		// Search button
		$('[data-action="wsf-kb-search"]').on('click', function() {

			$.WS_Form.this.sidebar_knowledgebase_search();
		});

		// Enter on keyword
		$('#wsf-kb-search-keyword').on('keydown', function(e) {

			var keyCode = e.keyCode || e.which;

			if(keyCode === 13) {

				$.WS_Form.this.sidebar_knowledgebase_search();
			}
		});

		// Wrap contact form in form tag
		var contact_html = $('#wsf-form-contact').html();
		var contact_html = '<form id="wsf-contact-form">' + contact_html + '</form>';
		$('#wsf-form-contact').html(contact_html);

		// Load support search system
		$.getScript('https://wsform.com/plugin-support/js/support_search.js', function() {

			new $.WS_Form_Support_Search({

				obj_input: $('#wsf_contact_inquiry'),
				obj_output: $('#wsf_contact_support_search_results'),
				results_class: 'notice notice-info',
				results_url_suffix: '?utm_source=ws_form&utm_medium=sidebar&utm_campaign=support_search'
			});
		});

		// Sidebar buttons use type=button, so handle click rather than form submit
		$('#wsf_contact_submit_lite').on('click', function(e) {

			window.open('https://wordpress.org/support/plugin/ws-form/');

			return false;
		});
	}

	// Sidebar - Knowledge Base - Search
	$.WS_Form.prototype.sidebar_knowledgebase_search = function() {

		var keyword = $('#wsf-kb-search-keyword').val();
		if(keyword == '') { return; }

		// Tidy up keyword
		keyword = keyword.trim();

		$.get(

			'https://wsform.com/plugin-support/knowledgebase_search.php?l=' + encodeURIComponent(ws_form_settings.locale_user) + '&e=' + encodeURIComponent(ws_form_settings.edition) + '&v=' + encodeURIComponent(ws_form_settings.version) + '&k=' + encodeURIComponent(keyword),
			function( data ) {

				$('#wsf-kb-content').html(data);
			}
		);
	}

	// Sidebar - Calc - Init (LITE upgrade modal)
	$.WS_Form.prototype.sidebar_calc = function(obj) {

		var ws_this = this;

		$('[data-action="wsf-calc"]', obj).on('click', function(e) {

			e.preventDefault();

			ws_this.confirm_modal(

				ws_this.language('calc_upgrade_message', false, false),
				false,
				{
					title: ws_this.language('calc_upgrade_title'),
					confirm_label: ws_this.language('upgrade_to_pro'),
					confirm_url: ws_this.get_plugin_website_url('/pricing/', 'calc'),
					cancel_label: ws_this.language('intro_learn_more'),
					cancel_url: ws_this.get_plugin_website_url('/knowledgebase/calculated-fields/', 'calc'),
					html: true
				}
			);
		});
	}
	// Sidebar - Variable Helper - Init
	$.WS_Form.prototype.sidebar_variable_helper = function(obj) {

		$('#wsf-sidebars').on('click', '[data-action="wsf-variable-helper"]', function() {

			// Variable helper
			$.WS_Form.this.variable_helper_modal_open(

				$(this).attr('data-option-meta-key') ? $('[data-meta-key="' + $(this).attr('data-option-meta-key') + '"]', $(this).closest('.wsf-field-wrapper')) : false,
				$(this).attr('data-group-id') ? $(this).attr('data-group-id') : false,
			);
		});
	}

	// Sidebar - Select list - Init
	$.WS_Form.prototype.sidebar_select_list = function(obj) {

		$('[data-action="wsf-select-list"]').on('click', function() {

			var meta_key = $(this).attr('data-option-meta-key');
			var field_wrapper = $(this).closest('.wsf-field-wrapper');
			var already_open = $(this).hasClass('wsf-select-list-open');

			$('.wsf-select-list', $('#wsf-sidebars')).remove();
			$('.wsf-select-list-open').removeClass('wsf-select-list-open').attr('autocomplete', 'false');

			if(!already_open) {

				$(this).addClass('wsf-select-list-open').attr('autocomplete', 'off');

				// Get heading
				var select_list_heading = (typeof $.WS_Form.meta_keys[meta_key].select_list_heading !== 'undefined') ? $.WS_Form.meta_keys[meta_key].select_list_heading : false;

				// List specified at meta key level
				$.WS_Form.this.sidebar_select_list_process(field_wrapper, $.WS_Form.meta_keys[meta_key].select_list, meta_key, select_list_heading);
			}
		});
	}

	// Get list of options for a select containing the form fields
	$.WS_Form.prototype.get_select_options_field = function(calc_out_filter) {

		if(typeof calc_out_filter !== 'undefined') { calc_out_filter = false; }

		var list_fields = [];

		for(var group_index in $.WS_Form.this.form.groups) {

			if(!$.WS_Form.this.form.groups.hasOwnProperty(group_index)) { continue; }

			var group = $.WS_Form.this.form.groups[group_index];

			for(var section_index in group.sections) {

				if(!group.sections.hasOwnProperty(section_index)) { continue; }

				var section = group.sections[section_index];

				for(var field_index in section.fields) {

					if(!section.fields.hasOwnProperty(field_index)) { continue; }

					var field = section.fields[field_index];

					var field_type_config = $.WS_Form.field_type_cache[field.type];

					var value_out = (typeof field_type_config.value_out) ? field_type_config.value_out : false;

					var calc_out = !calc_out_filter || ((typeof field_type_config.calc_out) ? field_type_config.calc_out : false);

					if(value_out && calc_out) {

						list_fields.push({

							'text': field.label + ' (' + this.language('id') + ': ' + field.id + ')',
							'value': '#field(' + field.id + ')',
							'group': $.WS_Form.this.language('field')
						});
					}
				}
			}
		}

		return list_fields;
	}

	$.WS_Form.prototype.sidebar_select_list_process = function(obj, list, meta_key, heading) {

		var ws_this = this;

		if(typeof heading === 'undefined') { heading = false; }

		// Build list
		var list_html = '<div class="wsf-select-list"><table>';

		if(heading !== false) { list_html += '<thead><tr><th>' + heading + '</th></tr></thead>'; }

		list_html += '<tbody>';

		var group_id_last = false;

		for(var list_index in list) {

			if(!list.hasOwnProperty(list_index)) { continue; }

			var list_item = list[list_index];

			if(typeof list_item.group_id !== 'undefined') {

				var group_id = list_item.group_id;
				if(group_id !== group_id_last) {

					list_html += '<tr><th>' + list_item.group_label + '</th></tr>';

					group_id_last = group_id;
				}

			}

			list_html += '<tr data-action="wsf-list-item-insert" data-action-html="' + $.WS_Form.this.esc_attr(list_item.value) + '"><td>' + $.WS_Form.this.esc_html(list_item.text) + '</td></tr>';
		}

		list_html += '</tbody></table></div>';

		// Append list
		var wsf_field_wrapper = $('[data-meta-key="' + this.esc_selector(meta_key) + '"]').closest('.wsf-field-wrapper');
		var wsf_helper = $('.wsf-helper', wsf_field_wrapper);

		if(wsf_helper.length) {

			$(list_html).insertBefore(wsf_helper);

		} else {
	
			$(list_html).insertAfter($('[data-meta-key="' + this.esc_selector(meta_key) + '"]'));
		}

		// Turn off loader
		$.WS_Form.this.loader_off();

		// Set up events
		$('[data-action="wsf-list-item-insert"]').on('click', function(e) {

			var insert_text = $(this).attr('data-action-html');

			$.WS_Form.this.input_insert_text($('[data-meta-key="' + ws_this.esc_selector(meta_key) + '"]'), insert_text);
		})
	}

	// Sidebar - Option - Action - Reload - Init
	$.WS_Form.prototype.sidebar_api_reload_init = function(obj) {

		// Action API method events
		this.api_reload_init(obj, function(obj, action_id, action_api_method) {

			// Initialize sidebar
			var inits = ['options-action', 'repeater'];
			var obj_sidebar_inner = obj.closest('.wsf-sidebar-inner');
			$.WS_Form.this.sidebar_inits(inits, obj_sidebar_inner);

			// Unlock sidebar
			$.WS_Form.this.sidebar_unlock();

		}, null, true);
	}

	// Sidebar - Option - Action - Init
	$.WS_Form.prototype.sidebar_option_action_init = function(obj, complete) {

		// Get select objects
		this.options_action_objects = $('[data-options-action-api-populate]', obj).toArray();

		// Start processing them
		this.sidebar_option_action_process(complete);
	}

	// Sidebar - Option - Action - Init
	$.WS_Form.prototype.sidebar_option_action_process = function(complete) {

		// If there are no more actions to process, then return true
		if(this.options_action_objects.length == 0) { 

			// Run complete function
			complete();

			return true;
		}

		// Get next select to populate
		var options_action_obj = $(this.options_action_objects.shift());

		// Get action ID and API method
		var action_id = options_action_obj.attr('data-options-action-id');
		if(action_id == undefined) {

			var action_id_meta_key = options_action_obj.attr('data-options-action-id-meta-key');
			if(action_id_meta_key != undefined) {

				action_id = $('[data-meta-key="' + this.esc_selector(action_id_meta_key) + '"]', $('#wsf-sidebars')).val();
			}
		}
		var action_api_method = options_action_obj.attr('data-options-action-api-populate');

		// Get list ID
		var list_id_meta_key = options_action_obj.attr('data-options-list-id-meta-key');
		var list_id = (list_id_meta_key != undefined) ? $('[data-meta-key="' + this.esc_selector(list_id_meta_key) + '"]', $('#wsf-sidebars')).val() : false;

		// Get list sub ID
		var list_sub_id_meta_key = options_action_obj.attr('data-options-list-sub-id-meta-key');
		var list_sub_id = (list_sub_id_meta_key != undefined) ? $('[data-meta-key="' + this.esc_selector(list_sub_id_meta_key) + '"]', $('#wsf-sidebars')).val() : false;

		// Check if list sub is required
		if(
			(list_sub_id_meta_key != undefined) &&
			!list_sub_id
		) {

			// Process next
			return this.sidebar_option_action_process(complete);
		}

		// Get API call path
		var api_call_path = $.WS_Form.this.action_api_method_path(action_id, action_api_method, list_id, list_sub_id);

		// Check action_id
		if(api_call_path === false) {

			// Process next
			return this.sidebar_option_action_process(complete);
		}

		// Get object and object ID
		var object = options_action_obj.attr('data-object');
		var object_id = options_action_obj.attr('data-object-id');
		var object_data = $.WS_Form.this.get_object_data(object, object_id, true);

		// Get meta key and meta value
		var meta_key = options_action_obj.attr('data-meta-key');

		// Get meta key config
		var meta_key_config = (typeof $.WS_Form.meta_keys[meta_key] !== 'undefined') ? $.WS_Form.meta_keys[meta_key] : false;
		if(meta_key_config === false) {

			// Process next
			return this.sidebar_option_action_process(complete);
		}

		// Check for repeater
		var repeater_meta_key = options_action_obj.attr('data-repeater-meta-key');

		// Get meta_value
		if(repeater_meta_key === undefined) {

			var meta_value = $.WS_Form.this.get_object_meta_value(object_data, meta_key, [], true);

		} else {

			// Get row index
			var row = options_action_obj.closest('tr');
			var row_index = row.index();

			// Get repeater data
			var repeater_meta_value_array = $.WS_Form.this.get_object_meta_value(object_data, repeater_meta_key, [], true);

			// Get row data
			var repeater_row_array = (typeof repeater_meta_value_array[row_index] !== 'undefined') ? repeater_meta_value_array[row_index] : [];

			// Get column (meta_value)
			var meta_value = (typeof repeater_row_array[meta_key] !== 'undefined') ? repeater_row_array[meta_key] : '';
		}

		// Check if options exist in cache
		if(typeof this.options_action_cache[api_call_path] === 'undefined') {

			// Lock sidebar
			$.WS_Form.this.sidebar_lock();

			// Make API call
			$.WS_Form.this.api_call(api_call_path, 'GET', false, function(response) {

				// Build options for action
				var options_action = [];

				if(typeof response.data !== 'undefined') {

					var rows = response.data;
					for(var row_index in rows) {

						if(!rows.hasOwnProperty(row_index)) { continue; }

						var row = rows[row_index];

						if(row === null) { continue; }

						var text = row.label;
						if((typeof row.required !== 'undefined') && row.required) { text += ' *'; }
						if((typeof row.no_map !== 'undefined') && row.no_map) { continue; }

						options_action.push({'value': row.id, 'text': text});
					}
				}

				// Add to cache
				$.WS_Form.this.options_action_cache[api_call_path] = options_action;

				// Render
				var sidebar_option_action_process_render_return = $.WS_Form.this.sidebar_option_action_process_render(options_action_obj, options_action, meta_value, complete);

				// Unlock sidebar
				$.WS_Form.this.sidebar_unlock();

				return sidebar_option_action_process_render_return;

			}, function() {

				// Failed, so attempt to process next
				var sidebar_option_action_process_return = $.WS_Form.this.sidebar_option_action_process(complete);

				// Unlock sidebar
				$.WS_Form.this.sidebar_unlock();

				return sidebar_option_action_process_return;

			}, true);	// Bypass loader

		} else {

			// Pull from cache
			var options_action = this.options_action_cache[api_call_path];

			// Render
			return this.sidebar_option_action_process_render(options_action_obj, options_action, meta_value, complete);
		}
	}

	// Sidebar - Lock
	$.WS_Form.prototype.sidebar_lock = function() {

		if(this.sidebar_lock_count === 0) {

			// Loader on
			this.loader_on();

			// Get sidebar object
			var sidebar_obj = $('#wsf-sidebars .wsf-sidebar-open');

			// Add class
			sidebar_obj.addClass('wsf-sidebar-locked');

			// Disable elements
			$('select[data-options-action-id-meta-key], select[data-options-action-id], .wsf-sidebar-footer button', sidebar_obj).prop('disabled', true).attr('data-lock-disabled', '');
		}

		this.sidebar_lock_count++;
	}

	// Sidebar - Unlock
	$.WS_Form.prototype.sidebar_unlock = function() {

		this.sidebar_lock_count--;

		if(this.sidebar_lock_count < 0) {

			this.sidebar_lock_count = 0;
		}

		if(this.sidebar_lock_count === 0) {

			// Loader off
			this.loader_off();

			// Get sidebar object
			var sidebar_obj = $('#wsf-sidebars .wsf-sidebar-open');

			// Remove class
			sidebar_obj.removeClass('wsf-sidebar-locked');

			// Enable elements
			$('[data-lock-disabled]', sidebar_obj).prop('disabled', false).removeAttr('data-lock-disabled');
		}
	}

	// Sidebar - Option - Action - Init
	$.WS_Form.prototype.sidebar_option_action_process_render = function(options_action_obj, options_action, meta_value, complete) {

		if(meta_value === false) { meta_value = ''; }

		var options_html = '';

		// Read meta key config
		var meta_key = options_action_obj.attr('data-meta-key');
		if(typeof $.WS_Form.meta_keys[meta_key] === 'undefined') { return this.sidebar_option_action_process(complete); }
		var meta_key_config = $.WS_Form.meta_keys[meta_key];

		// Insert blank option
		if(typeof meta_key_config.options_blank !== 'undefined') {

			options_html += '<option value="">' + this.esc_html(meta_key_config.options_blank) + '</option>';
		}

		// Render options
		for(var options_action_index in options_action) {

			if(!options_action.hasOwnProperty(options_action_index)) { continue; }
			if(typeof options_action[options_action_index] === 'function') { continue; }

			var option_action_single = options_action[options_action_index];

			options_html += '<option value="' + this.esc_attr(option_action_single.value) + '"' + ((meta_value.toString() === option_action_single.value.toString()) ? ' selected' : '') + '>' + this.esc_html(option_action_single.text) + '</option>';
		}

		// Populate
		options_action_obj.html(options_html);

		// Process next
		return this.sidebar_option_action_process(complete);
	}

	// Sidebar - Repeater - Init
	$.WS_Form.prototype.sidebar_repeater_init = function(obj_inner) {

		$('.wsf-repeater', obj_inner).each(function() {

			// Render
			$.WS_Form.this.sidebar_repeater_render($(this));
		});
	}

	// Sidebar - Repeater - Row - New
	$.WS_Form.prototype.sidebar_repeater_render = function(obj) {

		// Get data
		var repeater = this.sidebar_repeater_get(obj);

		// Get repeater HTML
		var sidebar_repeater_html_return = this.sidebar_repeater_html(repeater);

		// Render
		obj.html(sidebar_repeater_html_return.html);

		// Init
		this.sidebar_inits(sidebar_repeater_html_return.inits, obj);

		// Check for uniques
		if(repeater.meta_keys_unique !== false) {

			for(var meta_keys_unique_index in repeater.meta_keys_unique) {

				if(!repeater.meta_keys_unique.hasOwnProperty(meta_keys_unique_index)) { continue; }

				var meta_key_unique = repeater.meta_keys_unique[meta_keys_unique_index];

				// Read meta key config
				var meta_key_config = $.WS_Form.meta_keys[meta_key_unique];

				// meta_key_unique override
				if(typeof meta_key_config.key !== 'undefined') { meta_key_unique = meta_key_config.key; }

				this.sidebar_repeater_options_unique(meta_key_unique, obj);

				$('select[data-meta-key="' + this.esc_selector(meta_key_unique) + '"]', obj).on('change', function() {

					$.WS_Form.this.sidebar_repeater_options_unique(meta_key_unique, obj);
				});
			}
		}

		// Event - Add Row
		$('[data-action="wsf-repeater-row-add"] div', obj).on('click', function() {

			// Get data
			var repeater_obj = $(this).closest('.wsf-repeater');

			var object = repeater_obj.attr('data-object');
			var object_id = repeater_obj.attr('data-id');
			var object_data = $.WS_Form.this.get_object_data(object, object_id, true);

			var meta_key = repeater_obj.attr('data-meta-key');

			// Save repeater data
			$.WS_Form.this.object_data_update_by_meta_key(object, object_data, meta_key);

			// Get repeater data
			var repeater = $.WS_Form.this.sidebar_repeater_get(repeater_obj);

			// Get empty row
			var repeater_data_row = $.WS_Form.this.sidebar_repeater_row_new(repeater.meta_keys);

			// Add to data
			repeater.data.push(repeater_data_row);
			$.WS_Form.this.set_object_meta_value(repeater.object_data, repeater.meta_key, repeater.data);

			// Re-render
			$.WS_Form.this.sidebar_repeater_render(repeater_obj);
		});

		// Event - Delete Row
		$('[data-action="wsf-repeater-row-delete"]', obj).on('click', function() {

			// Get data
			var repeater_obj = $(this).closest('.wsf-repeater');

			var object = repeater_obj.attr('data-object');
			var object_id = repeater_obj.attr('data-id');
			var object_data = $.WS_Form.this.get_object_data(object, object_id, true);

			var meta_key = repeater_obj.attr('data-meta-key');

			// Get repeater data
			var repeater = $.WS_Form.this.sidebar_repeater_get(repeater_obj);

			// Get row data
			var row = $(this).closest('tr');
			var row_index = row.index();

			// Delete row from DOM
			row.remove();

			// Save repeater data
			$.WS_Form.this.object_data_update_by_meta_key(object, object_data, meta_key);

			// Re-render
			$.WS_Form.this.sidebar_repeater_render(repeater_obj);
		});

		// Rows - Sortable
		$('table.wsf-repeater-table', obj).sortable({

			items: 'tbody tr',
			containment: 'parent',
			cursor: 'move',
			tolerance: 'pointer',
			handle: '[data-action="wsf-repeater-row-sort"]',
			axis: 'y',
			cancel: '.wsf-ui-cancel, input[type=text]:not([readonly])',

			start: function(e, ui) {

				// Refresh sortable positions (to ensure helpers vertical positioning is correct)
				$('table.wsf-repeater-table', obj).sortable('refreshPositions');

				// Get index being dragged
				$.WS_Form.repeater_index_dragged_from = (ui.helper.index());
			},

			stop: function(e, ui) {

				// Get index dragged to
				var row_index_old = $.WS_Form.repeater_index_dragged_from;
				var row_index_new = ui.item.index();

				// Get meta key
				var meta_key = ui.item.closest('[data-meta-key]').attr('data-meta-key');
				if(!meta_key) { return; }
				if(typeof $.WS_Form.this.object_data_scratch.meta[meta_key] === 'undefined') { return; }

				// Get repeater rows
				var rows = $.WS_Form.this.object_data_scratch.meta[meta_key];
				if(typeof rows !== 'object') { return; }

				// Re-order
				rows.splice(row_index_new, 0, rows.splice(row_index_old, 1)[0]);
			}
		});	
	}

	// Sidebar - Repeater - Options Fields - Unique (Disable options that are already selected)
	$.WS_Form.prototype.sidebar_repeater_options_unique = function(meta_key_unique, obj) {

		var ws_this = this;

		var selected_values_all = [];

		$('select[data-meta-key="' + this.esc_selector(meta_key_unique) + '"]', obj).each(function() {

			// Add selected value
			var select_val = $(this).val();
			if(select_val != '') {

				selected_values_all.push(select_val);
			}

			// Reset options
			$('option:not([data-disabled-always])', $(this)).prop('disabled', false);
		});

		// Remove encoding
		for(var selected_values_index in selected_values_all) {

			if(!selected_values_all.hasOwnProperty(selected_values_index)) { continue; }

			if(typeof selected_values_all[selected_values_index] === 'string') {

				// Handle forward slashes
				selected_values_all[selected_values_index] = this.replace_all(selected_values_all[selected_values_index], '\\', '\\\\');
			}
		}

		$('select[data-meta-key="' + this.esc_selector(meta_key_unique) + '"]', obj).each(function() {

			// Get selected values
			var selected_values = $.extend(true, [], selected_values_all);

			// Remove the currently selected value
			var val_current = $(this).val();
			if(typeof val_current === 'string') {

				// Handle forward slashes
				val_current = $.WS_Form.this.replace_all(val_current, '\\', '\\\\');
			}
			var selected_value_index = selected_values.indexOf(val_current);
			if(selected_value_index > -1) { selected_values.splice(selected_value_index, 1); }

			// Disable the selected values
			for(var selected_values_index in selected_values) {

				if(!selected_values.hasOwnProperty(selected_values_index)) { continue; }

				$('option[value="' + ws_this.esc_selector(selected_values[selected_values_index]) + '"]:not([data-disabled-never])', $(this)).prop('disabled', true);
			}
		});
	}

	// Sidebar - Repeater - Row - New
	$.WS_Form.prototype.sidebar_repeater_row_new = function(meta_keys) {

		var repeater_row = {};

		for(var meta_keys_index in meta_keys) {

			if(!meta_keys.hasOwnProperty(meta_keys_index)) { continue; }

			var meta_key = meta_keys[meta_keys_index];

			// Ensure meta key is configured
			if(typeof $.WS_Form.meta_keys[meta_key] === 'undefined') { return false; }

			var meta_value = (typeof $.WS_Form.meta_keys[meta_key].default !== 'undefined') ? $.WS_Form.meta_keys[meta_key].default : '';

			if(typeof $.WS_Form.meta_keys[meta_key].key !== 'undefined') { meta_key = $.WS_Form.meta_keys[meta_key].key; }

			repeater_row[meta_key] = meta_value;
		}

		return repeater_row;
	}

	// Sidebar - Repeater - Get data
	$.WS_Form.prototype.sidebar_repeater_get = function(obj) {

		// Get meta key
		var meta_key = obj.attr('data-meta-key');

		// Read meta key config
		if(typeof $.WS_Form.meta_keys[meta_key] === 'undefined') { return false; }
		var meta_key_config = $.WS_Form.meta_keys[meta_key];

		// Read meta keys for repeater
		if(typeof meta_key_config.meta_keys !== 'object') { return false; }
		var meta_keys = meta_key_config.meta_keys;

		// Custom column names
		var columns = (typeof meta_key_config.columns !== 'undefined') ? meta_key_config.columns : false;

		// Read meta keys unique
		var meta_keys_unique = (typeof meta_key_config.meta_keys_unique !== 'undefined') ? meta_key_config.meta_keys_unique : false;

		// Get object
		var object = obj.attr('data-object');

		// Get object ID
		var object_id = obj.attr('data-id');

		// Get data
		var object_data = $.WS_Form.this.get_object_data(object, object_id, true);

		// Get repeater data
		var data = $.WS_Form.this.get_object_meta_value(object_data, meta_key, [], true);
		if(typeof data !== 'object') { data = []; }

		return {'object': object, 'object_id': object_id, 'meta_key': meta_key, 'meta_keys': meta_keys, 'meta_keys_unique': meta_keys_unique, 'object_data': object_data, 'data': data, 'columns': columns};
	}

	// Sidebar - Repeater - HTML
	$.WS_Form.prototype.sidebar_repeater_html = function(repeater) {

		var repeater_inits = [];

		// Build repeater
		var repeater_html = '<table class="wsf-repeater-table"><thead><tr>';

		// Blank column for sort icons
		repeater_html += '<th data-icon></th>';

		// Header columns
		for(var meta_keys_index in repeater.meta_keys) {

			if(!repeater.meta_keys.hasOwnProperty(meta_keys_index)) { continue; }

			var meta_keys_single = repeater.meta_keys[meta_keys_index];

			// Ensure meta key is configured
			if(typeof $.WS_Form.meta_keys[meta_keys_single] === 'undefined') { return false; }

			var meta_key_single = $.WS_Form.meta_keys[meta_keys_single];

			var column_id = (typeof meta_key_single.column_id !== 'undefined') ? ' data-id="' + this.esc_attr(meta_key_single.column_id) + '"' : '';

			if(repeater.columns && repeater.columns[meta_keys_index]) {

				// Custom column name
				repeater_html += '<th' + column_id + '>' + this.esc_html(repeater.columns[meta_keys_index]) + '</th>';

			} else {

				// Meta key label for column name
				repeater_html += '<th' + column_id + '>' + this.esc_html(meta_key_single.label) + '</th>';
			}
		}

		// Blank column for delete icons
		repeater_html += '<th data-icon></th>';

		repeater_html += '</tr></thead><tbody>';

		// Rows
		for(var repeater_data_index in repeater.data) {

			if(!repeater.data.hasOwnProperty(repeater_data_index)) { continue; }

			var repeater_data_row = repeater.data[repeater_data_index];

			var sidebar_html_return = this.sidebar_repeater_row_html(repeater, repeater_data_row, repeater.meta_key);

			repeater_html += sidebar_html_return.html;

			repeater_inits = repeater_inits.concat(sidebar_html_return.inits);
		}

		repeater_html += '</tbody></table>';

		// Add button
		repeater_html += '<div data-action="wsf-repeater-row-add"><div' + this.esc_attr_tooltip(this.language('repeater_row_add'), 'left') + '>' + this.svg('plus-circle') + '</div></div>';

		// Add column-toggle to repeater_inits
		repeater_inits.push('column-toggle');

		return {'html': repeater_html, 'inits': repeater_inits};
	}

	// Sidebar - Repeater - Row - HTML
	$.WS_Form.prototype.sidebar_repeater_row_html = function(repeater, repeater_data_row, repeater_meta_key) {

		var repeater_row_inits = [];

		var repeater_row_html = '<tr>';

		// Sort
		repeater_row_html += '<td data-icon><div data-action="wsf-repeater-row-sort"' + this.esc_attr_tooltip(this.language('repeater_row_sort'), 'top-left') + '>' + this.svg('sort') + '</div></td>'

		// Build object data (sidebar_html then uses this to extract the meta_value)
		var object_data = [];
		object_data.meta = repeater_data_row;

		for(var meta_keys_index in repeater.meta_keys) {

			if(!repeater.meta_keys.hasOwnProperty(meta_keys_index)) { continue; }

			var meta_keys_single = repeater.meta_keys[meta_keys_index];

			var meta_key_single = $.WS_Form.meta_keys[meta_keys_single];

			var column_id = (typeof meta_key_single.column_id !== 'undefined') ? ' data-id="' + this.esc_attr(meta_key_single.column_id) + '"' : '';

			var repeater_fieldset = {'fieldsets': {}};
			repeater_fieldset.fieldsets[repeater.object_id] = {'meta_keys': [meta_keys_single]};

			var sidebar_html_return = this.sidebar_html(repeater.object, repeater.object_id, object_data, repeater_fieldset, repeater_meta_key);

			repeater_row_html += '<td' + column_id + '>' + sidebar_html_return.html + '</td>';

			repeater_row_inits = repeater_row_inits.concat(sidebar_html_return.inits);
		}

		repeater_row_html += '<td data-icon><div data-action="wsf-repeater-row-delete"' + this.esc_attr_tooltip(this.language('repeater_row_delete'), 'top-right') + '>' + this.svg('delete-circle') + '</div></td>';

		repeater_row_html += '</tr>';

		return {'html': repeater_row_html, 'inits': repeater_row_inits};
	}

	// Sidebar - Range - Init
	$.WS_Form.prototype.sidebar_range_init = function(obj_inner) {

		// Configure all range sliders
		$('input[type="range"]', obj_inner).each(function() {

			// Value changes
			$(this).on('input', function() {

				$.WS_Form.this.sidebar_range_update(obj_inner, $(this));
			});

			$.WS_Form.this.sidebar_range_update(obj_inner, $(this));
		});
	}

	// Sidebar - Range - Process
	$.WS_Form.prototype.sidebar_range_update = function(obj_inner, obj) {

		var value = obj.val();
		var meta_key = obj.attr('data-meta-key');
		var range_value_mask = (typeof obj.attr('data-range-value-mask') !== 'undefined') ? obj.attr('data-range-value-mask') : '#value';

		var range_value_mask_lookups = {

			value: value,
			value_plural: (value == 1) ? '' : 's'
		};

		var range_value_html = this.mask_parse(range_value_mask, range_value_mask_lookups);

		$('#wsf_' + meta_key + '_range_value', obj_inner).html(range_value_html);
	}

	// Sidebar - Number - Init
	$.WS_Form.prototype.sidebar_number_init = function(obj_inner) {

		$('input[type="number"][data-meta-key]', obj_inner).each(function() {

			var obj = $(this);

			// Clamp saved invalid values when sidebar opens
			$.WS_Form.this.sidebar_number_clamp(obj);

			obj.off('blur.wsf_number').on('blur.wsf_number', function() {

				$.WS_Form.this.sidebar_number_clamp($(this));
			});
		});
	}

	// Sidebar - Number - Clamp to min/max/step
	$.WS_Form.prototype.sidebar_number_clamp = function(obj) {

		var value = obj.val();

		// Leave empty alone
		if(value === '') { return; }

		var min_attr = obj.attr('min');
		var max_attr = obj.attr('max');
		var step_attr = obj.attr('step');
		var has_min = (typeof min_attr !== 'undefined') && (min_attr !== '') && !isNaN(parseFloat(min_attr));
		var has_max = (typeof max_attr !== 'undefined') && (max_attr !== '') && !isNaN(parseFloat(max_attr));
		var min = has_min ? parseFloat(min_attr) : null;
		var max = has_max ? parseFloat(max_attr) : null;
		var num = parseFloat(value);

		// Non-numeric
		if(isNaN(num)) {

			var fallback = has_min ? String(min) : '';
			if(value !== fallback) {

				obj.val(fallback).trigger('change');
			}
			return;
		}

		// Snap to step
		if(
			(typeof step_attr !== 'undefined') &&
			(step_attr !== '') &&
			(step_attr !== 'any')
		) {

			var step = parseFloat(step_attr);

			if(!isNaN(step) && (step > 0)) {

				var base = has_min ? min : 0;
				num = base + (Math.round((num - base) / step) * step);

				// Avoid float noise
				var step_decimals = ((String(step).split('.')[1]) || '').length;
				num = parseFloat(num.toFixed(step_decimals));
			}
		}

		// Min / max
		if(has_min && (num < min)) { num = min; }
		if(has_max && (num > max)) { num = max; }

		// Prefer integer string when whole number
		var clamped = (num === Math.floor(num)) ? String(Math.floor(num)) : String(num);

		if(value !== clamped) {

			obj.val(clamped).trigger('change');
		}
	}

	// Sidebar - Tabs - Init
	$.WS_Form.prototype.sidebar_tabs_init = function(obj_outer, obj_inner) {

		var ws_this = this;

		// jQuery UI puts tabindex 0 on the active <li>. Keep links tabbable and <li> out of tab order.
		var sidebar_tabs_tabindex_enable = function() {

			$('.wsf-sidebar-tabs > li', obj_outer).attr('tabindex', -1);
			$('.wsf-sidebar-tabs a', obj_outer).attr('tabindex', 0);
		};

		// Init tabs
		obj_outer.tabs({

			create: function() {

				sidebar_tabs_tabindex_enable();
			},

			activate: function() {

				// Reset scrolling
				obj_inner.scrollTop(0);

				// Initialize TinyMCE
				$.WS_Form.this.sidebar_tinymce_init(obj_inner);

				// Initialize HTML
				$.WS_Form.this.sidebar_html_editor_init(obj_inner);

				// jQuery UI sets the active <li> tabindex after this callback returns
				window.setTimeout(sidebar_tabs_tabindex_enable, 0);

				// Slide secondary tab indicator
				ws_this.sidebar_tab_indicator_secondary_update(obj_outer);
			}
		});

		// Tab moves focus only. Enter or Space selects the tab, same as the primary nav.
		obj_outer.off('keydown.wsfSidebarTabs', '.wsf-sidebar-tabs a').on('keydown.wsfSidebarTabs', '.wsf-sidebar-tabs a', function(e) {

			if((e.key !== 'Enter') && (e.key !== ' ')) { return; }

			e.preventDefault();

			var index = $(this).closest('li').index();

			if(obj_outer.tabs('option', 'active') !== index) {

				obj_outer.tabs('option', 'active', index);
			}
		});

		sidebar_tabs_tabindex_enable();

		// Position secondary tab indicator for the initial tab
		ws_this.sidebar_tab_indicator_secondary_update(obj_outer);
	}

	// Sidebar - Tab indicator - Position under active tab (slides on change)
	// X + Y so wrapped Settings sub-tabs get the underline on the correct row
	$.WS_Form.prototype.sidebar_tab_indicator_update = function($list, $active) {

		if(!$list.length) { return; }

		if(!$active || !$active.length || !$active.is(':visible')) {

			$list.css({

				'--wsf-tab-indicator-opacity': '0'
			});
			return;
		}

		var list_rect = $list[0].getBoundingClientRect();
		var active_rect = $active[0].getBoundingClientRect();
		var indicator_height = 3;
		var left = Math.round(active_rect.left - list_rect.left);
		var top = Math.round(active_rect.bottom - list_rect.top - indicator_height);
		var width = Math.round(active_rect.width);

		$list.css({

			'--wsf-tab-indicator-opacity': '1',
			'--wsf-tab-indicator-width': width + 'px',
			'--wsf-tab-indicator-x': left + 'px',
			'--wsf-tab-indicator-y': top + 'px'
		});

		// Enable transition after the first paint so load doesn't animate from 0
		if(!$list.hasClass('wsf-sidebar-tab-indicator-ready')) {

			window.requestAnimationFrame(function() {

				$list.addClass('wsf-sidebar-tab-indicator-ready');
			});
		}
	}

	// Sidebar - Tab indicator - Primary nav
	$.WS_Form.prototype.sidebar_tab_indicator_primary_update = function() {

		var $nav = $('.wsf-sidebar-primary-nav');
		var $active = $nav.children('.wsf-sidebar-primary-nav-item-active');

		this.sidebar_tab_indicator_update($nav, $active);
	}

	// Sidebar - Tab indicator - Secondary tabs (Fields / Sections / …)
	$.WS_Form.prototype.sidebar_tab_indicator_secondary_update = function(obj_outer) {

		var ws_this = this;
		var $scope = obj_outer ? $(obj_outer) : $('#wsf-sidebars .wsf-sidebar-open');

		$('.wsf-sidebar-tabs', $scope).each(function() {

			var $list = $(this);
			var $active = $list.children('li.ui-tabs-active, li.ui-state-active').first();

			ws_this.sidebar_tab_indicator_update($list, $active);
		});
	}

	// Sidebar - Tab indicator - Refresh all visible
	$.WS_Form.prototype.sidebar_tab_indicator_refresh = function() {

		this.sidebar_tab_indicator_primary_update();
		this.sidebar_tab_indicator_secondary_update();
	}

	// Sidebar - Tab indicator - Refresh without chase (width jumps: expand / contract)
	$.WS_Form.prototype.sidebar_tab_indicator_refresh_instant = function() {

		var $sidebars = $('#wsf-sidebars');

		$sidebars.addClass('wsf-sidebars-resizing');
		this.sidebar_tab_indicator_refresh();

		// Keep transitions off until the new position has painted
		window.requestAnimationFrame(function() {

			window.requestAnimationFrame(function() {

				$sidebars.removeClass('wsf-sidebars-resizing');
			});
		});
	}

	// Sidebar - Field Select - Init
	$.WS_Form.prototype.sidebar_field_select_init = function() {

		// Build search array
		var search_array = [];

		for(var group_key in $.WS_Form.field_types) {

			if(!$.WS_Form.field_types.hasOwnProperty(group_key)) { continue; }
 
			// Get group
			var group = $.WS_Form.field_types[group_key];
			var group_label = group.label.toLowerCase();

			// Get types in group
			var types = group.types;

			// Skip empty groups
			if(types.length == 0) { continue; }

			// Run through each type
			for (var type in types) {

				if(!types.hasOwnProperty(type)) { continue; }

				// Get field type config
				var field_type_config = types[type];

				// Build keyword
				var keyword = field_type_config.label.toLowerCase();
				if(typeof field_type_config.keyword !== 'undefined') {

					keyword += ' ' + field_type_config.keyword.toLowerCase();
				}
				keyword += ' ' + group_label;

				// Add field type to search array
				search_array.push({keyword: keyword, type: type});
			}
		}

		// Keyword search
		var field_select_html = '<fieldset class="wsf-fieldset"><div class="wsf-field-wrapper""><input id="wsf-field-selector-search" class="wsf-field" type="search" placeholder="' + this.language('field_search') + '" /></div></fieldset>';

		// Field select
		field_select_html += '<div class="wsf-field-selector">' + this.sidebar_field_select_html() + '</div>';

		field_select_html += this.sidebar_upgrade_html('field_selector_upgrade', 'sidebar_toolbox');

		// Add field types
		$('#wsf-form-field-selector').html(field_select_html);

		// Search
		$('#wsf-field-selector-search').on('change input', function() {

			var keywords = $(this).val();
			keywords = keywords.toLowerCase().trim();

			var keyword_array = keywords.split(' ');

			var types_matched = [];

			for(var keyword_array_index in keyword_array) {

				if(!keyword_array.hasOwnProperty(keyword_array_index)) { continue; }

				var keyword = keyword_array[keyword_array_index];

				// Trim keyword
				keyword = keyword.trim();

				for(var search_array_index in search_array) {

					if(!search_array.hasOwnProperty(search_array_index)) { continue; }

					var search_array_config = search_array[search_array_index];

					var score = 0;

					var search_array_keyword = search_array_config.keyword;

					var search_array_keyword_indexof = search_array_keyword.indexOf(keyword);

					if(search_array_keyword_indexof === 0) { score += 2; }
					if(search_array_keyword_indexof > 0) { score += 1; }

					if(score > 0) {

						if(typeof types_matched[search_array_config.type] === 'undefined') {

							types_matched[search_array_config.type] = score;

						} else {

							types_matched[search_array_config.type] += score;
						}
					}
				};
			}

			// Sort by score descending
			var types_matched = Object.fromEntries(Object.entries(types_matched).sort(([, a], [, b]) => b - a));

			// Hide all
			$('#wsf-form-field-selector li.wsf-field-selector-group').hide();
			$('#wsf-form-field-selector li.wsf-field-wrapper[data-type]').hide().attr('data-hidden', '');

			// Show matching types
			for(var type in types_matched) {

				if(!types_matched.hasOwnProperty(type)) { continue; }

				$('#wsf-form-field-selector li.wsf-field-wrapper[data-type="' + $.WS_Form.this.esc_selector(type) + '"]').show().removeAttr('data-hidden');
			}

			// Show groups that have matching types
			$('#wsf-form-field-selector li.wsf-field-selector-group').each(function() {

				if($('li.wsf-field-wrapper:not([data-hidden])', $(this)).length) {

					$(this).show();
				}
			});
		});

		// Make field types draggable
		$('.wsf-field-selector-group > ul > li:not(.wsf-pro-required)').draggable({

			connectToSortable: '.wsf-fields',
			helper: 'clone',
			zIndex: 100001,
			cancel: '.wsf-field-disabled, .wsf-pro-required',
			appendTo: '#wsf-field-draggable ul',
			distance: 3,
			start: function(e, ui) {

				// Set correct width
				ui.helper.width($(this).width());

				// Add label
				var field_label = $('.wsf-field-type', ui.helper).html();
				$('.wsf-field-label', ui.helper).append('<input type="text" value="' + $.WS_Form.this.esc_attr(field_label) + '" readonly aria-label="' + $.WS_Form.this.esc_attr($.WS_Form.this.language('field_label')) + '">');

				// Store the field object that was cloned
				$.WS_Form.this.dragged_field = $(ui.helper);

				// Mobile reset
				$.WS_Form.this.sidebar_reset_mobile();
			},
			drag: function() {

				$.WS_Form.this.field_type_click_drag_check = true;
			},
			stop: function() {

				if(!$.WS_Form.this.dragged_field_in_section) {

					$.WS_Form.this.dragged_field = null;
				}
			}

		}).disableSelection();

		// Make field type clickable
		$('.wsf-field-selector-group > ul > li:not(.wsf-pro-required)').on('mousedown', function() {

			$.WS_Form.this.field_type_click_drag_check = false;
		});
		$('.wsf-field-selector-group > ul > li:not(.wsf-pro-required)').on('mouseup', function() {

			if(
				!$(this).hasClass('wsf-field-disabled') &&
				($.WS_Form.this.field_type_click_drag_check === false) &&
				!$('body').hasClass('wsf-column-size-change-body') &&
				!$('body').hasClass('wsf-offset-change-body') &&
				!$('#wsf-sidebars').hasClass('wsf-sidebars-resizing') &&
				!$.WS_Form.this.dragging
			) {

				// Get field type
				var field_type = $(this).attr('data-type');

				// Get field type data
				var field_type_config = $.WS_Form.field_type_cache[field_type];

				// Check to see if multiple attribute is set
				var multiple = (typeof field_type_config.multiple !== 'undefined') ? field_type_config.multiple : true;
				if(!multiple) { $(this).addClass('wsf-field-disabled'); }

				// Get section ID
				var section_id = $.WS_Form.this.field_type_click_section_id_set();
				if(section_id === false) { return; }

				// Build field HTML
				var field_html = '<li class="wsf-field-wrapper" data-type="' + $.WS_Form.this.esc_attr(field_type) + '">' + $(this).html() + '</li>';
				$('#wsf-fields-' + $.WS_Form.this.esc_selector(section_id)).append(field_html);

				// Get new field object
				var field_obj = $('#wsf-fields-' + $.WS_Form.this.esc_selector(section_id) + ' li').last();

				// Set label
				var field_label = $('.wsf-field-type', $(this)).html();
				$('.wsf-field-label', field_obj).append('<input type="text" value="' + $.WS_Form.this.esc_attr(field_label) + '" readonly aria-label="' + $.WS_Form.this.esc_attr($.WS_Form.this.language('field_label')) + '>');

				// Push new field to AJAX
				$.WS_Form.this.field_post(field_obj);

				// Init UI
				$.WS_Form.this.init_ui();
			}
		});

		// Button - Cancel
		$('[data-action="wsf-sidebar-cancel"]', $('#wsf-sidebar-toolbox')).on('click', function() {

			$.WS_Form.this.sidebar_reset();
		});
	}

	// Sidebar - Field Select - HTML
	$.WS_Form.prototype.sidebar_field_select_html = function() {

		var field_select_html = '<ul>';

		// Add field types
		for (var group_key in $.WS_Form.field_types) {

			var group = $.WS_Form.field_types[group_key];
			var label = group.label;
			var types = group.types;

			// Skip empty groups
			if(types.length == 0) { continue; }

			var field_select_html_fields = '';

			// Add field types
			for (var type in types) {

				var field_type = types[type];

				// Is pro required? (i.e. edition is not pro)
				var pro_required = field_type.pro_required;
				if(pro_required) { continue; }

				// Build knowledge base HTML
				if((typeof field_type.kb_url !== 'undefined')) {

					var kb_url = this.get_plugin_website_url(field_type.kb_url, 'field_select');
					field_select_html_fields += '<li class="wsf-field-wrapper' + (pro_required ? ' wsf-pro-required' : '') + '" data-type="' + this.esc_attr(type) + '">' + (pro_required ? '<a href="' + this.esc_url(kb_url) + '" target="_blank">' : '') + '<div class="wsf-field-inner"><div class="wsf-field-label">' + field_type.icon + '</div><div class="wsf-field-type">' + field_type.label + '</div></div>' + (pro_required ? '</a>' : '') + '</li>';

				} else {

					field_select_html_fields += '<li class="wsf-field-wrapper' + (pro_required ? ' wsf-pro-required' : '') + '" data-type="' + this.esc_attr(type) + '">' + '<div class="wsf-field-inner"><div class="wsf-field-label">' + field_type.icon + '</div><div class="wsf-field-type">' + field_type.label + '</div></div></li>';
				}
			}

			if(field_select_html_fields != '') {

				var field_select_heading = label;

				// Hint on the Basic group only
				if(group_key === 'basic') {

					field_select_heading += '<span class="wsf-field-selector-hint"><svg width="10" height="10" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.042 1.617 8.34 3.234M2.468 4.936.001 4.255M3.234 8.34l-1.616 1.702M4.256 0l.68 2.468M5.819 6.374a.424.424 0 0 1 .555-.556l9.361 3.83a.425.425 0 0 1-.063.807l-3.7.886a.85.85 0 0 0-.63.629l-.885 3.702a.425.425 0 0 1-.809.063z"/></svg>' + this.language('field_selector_hint') + '</span>';
				}

				field_select_html += '<li class="wsf-field-selector-group wsf-fields-group-' + group_key + '"><h3>' + field_select_heading + '</h3><ul>' + field_select_html_fields + '</ul></li>';
			}
		}

		field_select_html += '</ul>';

		return field_select_html;
	}

	// Sidebar - Section Select - Init
	$.WS_Form.prototype.sidebar_section_select_init = function() {

		// Build search array
		var search_array = [];

		// Add field types
		for(var template_category_index in $.WS_Form.templates_section) {

			if(!$.WS_Form.templates_section.hasOwnProperty(template_category_index)) { continue; }

			// Get template category
			var template_category = $.WS_Form.templates_section[template_category_index];

			// Get template category label
			if(typeof template_category.label !== 'string') { continue; }
			var template_category_label = template_category.label.toLowerCase();

			// Get templates
			if(typeof template_category.templates !== 'object') { continue; }
			var templates = template_category.templates;

			// Skip empty template categories
			if(templates.length == 0) { continue; }

			// Add field types
			for(var template_key in templates) {

				if(!templates.hasOwnProperty(template_key)) { continue; }

				// Get template
				var template = templates[template_key];

				// Get template ID
				if(typeof template.id === 'undefined') { continue; }
				var template_id = template.id;

				// Build keyword
				if(typeof template.label !== 'string') { continue; }
				var keyword = template.label.toLowerCase();

				if(typeof template.keyword !== 'undefined') {

					keyword += ' ' + template.keyword.toLowerCase();
				}
				keyword += ' ' + template_category_label;

				// Add field type to search array
				search_array.push({keyword: keyword, id: template_id});				
			}
		}

		// Keyword search
		var section_select_html = '<fieldset class="wsf-fieldset"><div class="wsf-field-wrapper""><input id="wsf-section-selector-search" class="wsf-field" type="search" placeholder="' + this.language('section_search') + '" /></div></fieldset>';

		// Section select
		section_select_html += '<div class="wsf-section-selector">' + this.sidebar_section_select_html() + '</div>';

		var section_selector_obj = $('#wsf-form-section-selector');

		section_select_html += this.sidebar_upgrade_html('section_selector_upgrade', 'sidebar_toolbox');

		// Add sections
		section_selector_obj.html(section_select_html);

		var section_sidebar_obj = section_selector_obj.closest('.wsf-sidebar');

		$('.wsf-section-selector-group', section_selector_obj).each(function() {

			var section_select_group_obj = $(this);

			var section_upload_window = $('.wsf-section-selector-upload-json-window', section_select_group_obj);

			if(!section_upload_window.length) { return; }

			section_upload_window.data('wsf-sidebar', section_sidebar_obj);

			var section_upload_reset = function() {

				$('.wsf-object-upload-intro', section_upload_window).show();
				$('.wsf-uploads', section_upload_window).empty();
				section_upload_window.hide();
			};

			var section_upload_show = function() {

				$('.wsf-object-upload-intro', section_upload_window).show();
				$.WS_Form.this.sidebar_upload_dropzone_show(section_upload_window);
			};

			// Drag over / drop / leave on the dedicated sidebar drop zone
			section_upload_window.on('dragover', function (e) {

				e.stopPropagation();
				e.preventDefault();
			});

			section_upload_window.on('drop', function (e) {

				e.preventDefault();

				var files = e.originalEvent.dataTransfer.files;

				$.WS_Form.this.section_upload_json(files, $(this), function(response) {

					// Handle response from template API endpoing
					$.WS_Form.this.template_api_response(response);

				}, section_upload_reset);
			});

			section_upload_window.on('dragleave', function (e) {

				// Keep overlay visible while uploading
				if($('.wsf-uploads', section_upload_window).children().length) { return; }

				section_upload_window.hide();
			});

			// Upload
			$('[data-action="wsf-section-upload"]', $(this)).on('click', function(e) {

				// Click file input
				$('input[id="wsf-section-upload-file"]', section_select_group_obj).trigger('click');
			});

			$('input[id="wsf-section-upload-file"]', $(this)).on('change', function() {

				var files = $('input[id="wsf-section-upload-file"]').prop("files");

				if(files.length > 0) {

					$('.wsf-uploads', section_upload_window).empty();
					section_upload_show();
					$.WS_Form.this.section_upload_json(files, section_upload_window, function(response) {

						// Handle response from template API endpoing
						$.WS_Form.this.template_api_response(response);

					}, section_upload_reset);
				}
			});
		});

		// Drag enter on Sections panel — show user-library drop zone under sub-nav
		var section_upload_window = $('.wsf-section-selector-upload-json-window', section_selector_obj).first();
		if(section_upload_window.length) {

			section_upload_window.data('wsf-sidebar', section_sidebar_obj);

			section_sidebar_obj.off('dragenter.wsf_section_upload').on('dragenter.wsf_section_upload', function (e) {

				e.stopPropagation();
				e.preventDefault();

				if(!$.WS_Form.this.drag_is_file(e)) { return; }

				// Only when Sections tab panel is visible
				if(!section_selector_obj.is(':visible')) { return; }

				if($('.wsf-uploads', section_upload_window).children().length) { return; }

				$('.wsf-object-upload-intro', section_upload_window).show();
				$.WS_Form.this.sidebar_upload_dropzone_show(section_upload_window);
			});
		}

		// Export
		$('[data-action="wsf-section-download"]', section_selector_obj).on('mouseup', function(e) {

			e.preventDefault();
			e.stopPropagation();

			// Get section
			var section_obj = $(this).closest('.wsf-section');

			// Get template ID
			var template_id = section_obj.attr('data-id');

			// Download template
			$.WS_Form.this.template_download(template_id);
		});

		// Delete
		$('[data-action="wsf-section-delete"]', section_selector_obj).on('mouseup', function(e) {

			e.preventDefault();
			e.stopPropagation();

			// Get section
			var section_obj = $(this).closest('.wsf-section');

			// Get template ID
			var template_id = section_obj.attr('data-id');

			// Buttons
			var buttons = [

				{label:$.WS_Form.this.language('cancel'), action:'wsf-cancel'},
				{label:$.WS_Form.this.language('delete'), action:'wsf-confirm', class:'wsf-button-danger'}
			];

			$.WS_Form.this.popover($.WS_Form.this.language('confirm_section_template_delete'), buttons, section_obj, function() {

				// Build params
				var params = {

					type: 			'section',
					template_id: 	template_id,
				};

				// Call AJAX request
				$.WS_Form.this.api_call('template/delete/', 'POST', params, function(response) {

					// Handle response from template API endpoing
					$.WS_Form.this.template_api_response(response);

					// Loader off
					$.WS_Form.this.loader_off();
				});
			});
		});

		// Search
		$('#wsf-section-selector-search', section_selector_obj).on('change input', function() {

			var keywords = $(this).val();
			keywords = keywords.toLowerCase().trim();

			var keyword_array = keywords.split(' ');

			var ids_matched = [];

			for(var keyword_array_index in keyword_array) {

				if(!keyword_array.hasOwnProperty(keyword_array_index)) { continue; }

				var keyword = keyword_array[keyword_array_index];
				keyword = keyword.trim();

				search_array.find(function(search_array_config) {

					var score = 0;

					var search_array_keyword = search_array_config.keyword;

					var search_array_keyword_indexof = search_array_keyword.indexOf(keyword);

					if(search_array_keyword_indexof === 0) { score += 2; }
					if(search_array_keyword_indexof > 0) { score += 1; }

					if(score > 0) {

						if(typeof ids_matched[search_array_config.id] === 'undefined') {

							ids_matched[search_array_config.id] = score;

						} else {

							ids_matched[search_array_config.id] += score;
						}
					}
				});
			}

			// Order by score
			function ids_matched_compare(a, b) {

				return (a == b) ? 0 : ((a < b) ? -1 : 1);
			}
			ids_matched.sort(ids_matched_compare);

			// Hide all
			var form_section_select_obj = $('#wsf-form-section-selector');
			$('li.wsf-section-selector-group', form_section_select_obj).hide();
			$('li.wsf-section[data-id], li.wsf-section-blank', form_section_select_obj).hide().attr('data-hidden', '');

			// Show matching types
			for(var id in ids_matched) {

				if(!ids_matched.hasOwnProperty(id)) { continue; }

				$('li.wsf-section[data-id="' + $.WS_Form.this.esc_selector(id) + '"]', form_section_select_obj).show().removeAttr('data-hidden');
			}

			// If nothing is hidden, show blank sections
			if(!$('li.wsf-section[data-hidden]', form_section_select_obj).length) {

				$('li.wsf-section-blank', form_section_select_obj).show().removeAttr('data-hidden');
			}

			// Show groups that have matching types
			$('.wsf-section-selector-group', form_section_select_obj).each(function() {

				if($('li.wsf-section:not([data-hidden]),li.wsf-section-blank:not([data-hidden])', $(this)).length) {

					$(this).show();
				}
			});
		});

		// Make sections draggable
		$('.wsf-section-selector-group > ul.wsf-section-selector-group-sections > li:not(.wsf-pro-required,.wsf-section-blank)').draggable({

			connectToSortable: '.wsf-sections',
			helper: 'clone',
			zIndex: 100001,
			cancel: '.wsf-section-disabled, .wsf-pro-required, [data-action]',
			appendTo: '#wsf-section-draggable ul',
			distance: 3,
			start: function(e, ui) {

				// Set correct width
				ui.helper.width($(this).width());

				// Store the field object that was cloned
				$.WS_Form.this.dragged_section = $(ui.helper);

				// Mobile reset
				$.WS_Form.this.sidebar_reset_mobile();
			},
			drag: function() {

				$.WS_Form.this.section_id_click_drag_check = true;
			},
			stop: function() {

				if(!$.WS_Form.this.dragged_section_in_group) {

					$.WS_Form.this.dragged_section = null;
				}
			}

		}).disableSelection();

		// Make section type clickable
		$('.wsf-section-selector-group > ul.wsf-section-selector-group-sections > li:not(.wsf-pro-required,.wsf-section-blank)').on('mousedown', function() {

			$.WS_Form.this.section_type_click_drag_check = false;
		});
		$('.wsf-section-selector-group > ul.wsf-section-selector-group-sections > li:not(.wsf-pro-required,.wsf-section-blank)').on('mouseup', function() {

			if(
				!$(this).hasClass('wsf-section-disabled') &&
				($.WS_Form.this.section_type_click_drag_check === false) &&
				!$('body').hasClass('wsf-column-size-change-body') &&
				!$('body').hasClass('wsf-offset-change-body') &&
				!$('#wsf-sidebars').hasClass('wsf-sidebars-resizing') &&
				!$.WS_Form.this.dragging
			) {

				// Get height of helper
				var height = $('.wsf-section-inner', $(this)).height();

				// Get template title
				var label = $('.wsf-template-title tspan', $(this)).html();

				// Get data ID
				var id = $(this).attr('data-id');

				// Get currently active tab index
				var group_id = $('.wsf-group-tabs li.ui-tabs-active').attr('data-id');

				// Get current group
				var group_obj = ($('.wsf-groups .wsf-group[data-id="' + $.WS_Form.this.esc_selector(group_id) + '"]', $.WS_Form.this.form_obj));

				// Build section HTML
				var section_html = '<li class="wsf-section" data-id="' + $.WS_Form.this.esc_attr(id) + '"><div class="wsf-section-inner" style="height:' + $.WS_Form.this.esc_attr(height) + 'px"><div class="wsf-section-label"><input type="text" value="' + $.WS_Form.this.esc_attr(label) + '" readonly></div><div class="wsf-section-type">' + $.WS_Form.this.language('section') + '</div></div></li>';

				// Append HTML to group
				$('ul.wsf-sections', group_obj).append(section_html);

				// Get section
				var section_obj = $('ul.wsf-sections li', group_obj).last();

				// Push new section to AJAX
				$.WS_Form.this.template_section_post(section_obj);

				// Init UI
				$.WS_Form.this.init_ui();
			}
		});
	}

	$.WS_Form.prototype.sidebar_section_select_html = function() {

		var section_select_html = '<ul>';

		// Add field types
		for(var template_category_index in $.WS_Form.templates_section) {

			if(!$.WS_Form.templates_section.hasOwnProperty(template_category_index)) { continue; }

			var template_category = $.WS_Form.templates_section[template_category_index];

			var template_category_id = template_category.id;
			var template_category_label = template_category.label;
			var template_category_upload = (typeof template_category.upload !== 'undefined') ? template_category.upload : false;
			var template_category_download = (typeof template_category.download !== 'undefined') ? template_category.download : false;
			var template_category_delete = (typeof template_category.delete !== 'undefined') ? template_category.delete : false;
			var templates = template_category.templates;

			// Skip empty template categories
			if(
				(template_category_id != 'wsfuser') &&
				(templates.length == 0)

			) { continue; }

			var section_select_html_templates = '';

			// Add field types
			for(var template_index in templates) {

				if(!templates.hasOwnProperty(template_index)) { continue; }

				var template = templates[template_index];
				var template_id = template.id;
				var template_label = template.label;
				var template_pro_required = template.pro_required;

				// Is pro required? (i.e. edition is not pro)
				if(template_pro_required) { continue; }

				// Template
				section_select_html_templates += '<li class="wsf-section' + (template_pro_required ? ' wsf-pro-required' : '') + '" data-id="' + this.esc_attr(template_id) + '" aria-label="' + this.esc_attr(template_label) + '"><div class="wsf-section-inner">' + template.svg + '</div>';

				// Download icon
				if(template_category_download) {

					section_select_html_templates += '<div data-action="wsf-section-download"' + this.esc_attr_tooltip(this.language('section_download'), 'top-right') + '>' + this.svg('download') + '</div>';
				}

				// Delete icon
				if(template_category_delete) {

					section_select_html_templates += '<div data-action="wsf-section-delete"' + this.esc_attr_tooltip(this.language('section_delete'), 'top-right') + '>' + this.svg('delete') + '</div>';
				}

				section_select_html_templates += '</li>';
			}

			if(
				(section_select_html_templates == '') &&
				(template_category_id == 'wsfuser')
			) {

				section_select_html_templates = '<li class="wsf-section-blank"><div>' + this.language('section_selector_drop_zone', false, false) + '</div></li>';
			}

			if(section_select_html_templates != '') {

				section_select_html += '<li class="wsf-section-selector-group">';

				// Icon array
				var li_array = [];

				// Icon - Upload
				if(template_category_upload) {

					li_array.push('<li><div data-action="wsf-section-upload"' + this.esc_attr_tooltip(this.language('section_selector_import'), 'top-right') + '>' + this.svg('upload') + '</div><input type="file" class="wsf-section-upload" id="wsf-section-upload-file" accept=".json"/></li>');
				}

				if(li_array.length) { section_select_html += '<ul class="wsf-section-selector-group-options">' + li_array.join('') + '</ul>'; }

				// Category label + Sections
				section_select_html += '<h3>' + template_category_label + '</h3><ul class="wsf-section-selector-group-sections">' + section_select_html_templates + '</ul>';

				// Drop zone
				if(template_category_id == 'wsfuser') {

					section_select_html += '<div class="wsf-section-selector-upload-json-window"><div class="wsf-section-selector-upload-json-window-content"><div class="wsf-object-upload-intro"><div class="wsf-object-upload-icon" aria-hidden="true">' + this.svg('upload') + '</div><h1>' + this.language('drop_zone_section') + '</h1></div><div class="wsf-uploads"></div></div></div>';
				}

				section_select_html += '</li>';
			}
		}

		section_select_html += '</ul>';

		return section_select_html;
	}

	// Section - Uploader
	$.WS_Form.prototype.section_upload_json = function(files, obj, success_callback, error_callback, show_confirm) {

		// Hide H1
		$('.wsf-object-upload-intro', obj).hide();

		if(files.length == 0) {

			error_callback();

			return false;
		}

		// Create form data
		var form_data = new FormData();
		form_data.append('file', files[0]);
		form_data.append(ws_form_settings.wsf_nonce_field_name, ws_form_settings.wsf_nonce);

		// Create status bar for this file
		var status_bar = new this.upload_status_bar(this, obj)

		// Populate status_bar
		status_bar.populate(files[0].name, files[0].size);

		// Send file to the server using AJAX
		this.section_upload_ajax(form_data, status_bar, obj, success_callback, error_callback);
	}

	// Section - Uploaded JSON - AJAX request
	$.WS_Form.prototype.section_upload_ajax = function(form_data, status_bar, obj, success_callback, error_callback) {

		var url = ws_form_settings.url_ajax + 'template/upload/json';

		var jqXHR = $.ajax({

			beforeSend: function(xhr) {

				xhr.setRequestHeader('X-WP-Nonce', ws_form_settings.x_wp_nonce);
			},

			xhr: function() {

				// Upload progress
				var xhrobj = $.ajaxSettings.xhr();
				if (xhrobj.upload) {

					xhrobj.upload.addEventListener('progress', function(e) {

						var percent = 0;
						var position = e.loaded || e.position;
						var total = e.total;
						if (e.lengthComputable) {
							percent = Math.ceil(position / total * 100);
						}

						status_bar.set_progress(percent);

					}, false);
				}

				return xhrobj;
			},

			url: url,
			type: 'POST',
			contentType: false,
			processData: false,
			cache: false,
			data: form_data,

			success: function(response) {

				status_bar.set_phase('done');

				setTimeout(function() {

					if(typeof success_callback === 'function') { success_callback(response); }
				}, 2000);
			},

			error: function(response) {

				status_bar.set_phase('error');

				setTimeout(function() {

					$.WS_Form.this.api_call_error_handler(response, url, error_callback);
				}, 2000);
			}
		});

		status_bar.set_abort(jqXHR);
	}

	// Sidebar - Form History - Init
	$.WS_Form.prototype.sidebar_form_history_init = function() {

		// Inject HTML
		var form_history_html = '<div class="wsf-form-history">';
		form_history_html += '<ul></ul>';
		form_history_html += '<div class="wsf-form-history-rollback" style="display:none;">';
		form_history_html += '<hr />';
		form_history_html += '<button type="button" class="wsf-button wsf-button-full wsf-button-small wsf-button-danger" data-action="wsf-form-rollback">' + this.language('history_rollback') + '</button>';
		form_history_html += '<div class="wsf-form-history-rollback-meta"></div>';
		form_history_html += '</div>';
		form_history_html += '</div>';
		$('#wsf-form-form-history').html(form_history_html);

		// Event - Rollback
		$('.wsf-form-history [data-action="wsf-form-rollback"]').on('click', function() {

			$.WS_Form.this.form_rollback();
		});

		// Render rollback control
		this.sidebar_form_history_rollback_render();

		// Event - History - Mouse - Leave
		if(!this.touch_device) {

			$('.wsf-form-history ul').on('mouseleave', function() {

				var history_index = $.WS_Form.this.history_index;
				$.WS_Form.this.history_pull(history_index);

				// Update history classes
				$.WS_Form.this.sidebar_form_history_classes();
			});
		}
	}

	// Sidebar - Form History - Rollback render
	$.WS_Form.prototype.sidebar_form_history_rollback_render = function() {

		var rollback_obj = $('.wsf-form-history-rollback');
		if(!rollback_obj.length) { return; }

		var published_checksum = (typeof this.form.published_checksum !== 'undefined') ? this.form.published_checksum : this.published_checksum;
		var checksum = (typeof this.form.checksum !== 'undefined') ? this.form.checksum : '';
		var show_rollback = (

			(published_checksum !== '') &&
			(published_checksum !== null) &&
			(checksum !== '') &&
			(checksum !== published_checksum)
		);

		if(show_rollback) {

			var meta_html = '';
			var date_publish_wp = (typeof this.form.date_publish_wp !== 'undefined') ? this.form.date_publish_wp : '';
			if(date_publish_wp !== '') {

				meta_html = this.language('history_rollback_last_published', this.esc_html(date_publish_wp), false);
			}
			$('.wsf-form-history-rollback-meta', rollback_obj).html(meta_html);
			rollback_obj.show();

		} else {

			rollback_obj.hide();
		}
	}

	// Form - Rollback to publish state
	$.WS_Form.prototype.form_rollback = function() {

		var messages = [this.language('history_rollback_confirm', false, false)];
		var date_publish_wp = (typeof this.form.date_publish_wp !== 'undefined') ? this.form.date_publish_wp : '';

		if(date_publish_wp !== '') {

			messages.push(this.language('history_rollback_last_published', date_publish_wp, false));
		}

		this.confirm_modal(

			messages,
			function() {

				$.WS_Form.this.form_rollback_process();
			},
			{
				title: this.language('history_rollback'),
				confirm_label: this.language('history_rollback_button'),
				confirm_button_class: 'wsf-button-danger'
			}
		);
	}

	// Form - Rollback to publish state - Process
	$.WS_Form.prototype.form_rollback_process = function() {

		// Hide rollback control immediately so it cannot be clicked again
		$('.wsf-form-history-rollback').hide();

		// Loader on
		this.loader_on();

		// Save any updates
		this.object_save_changes();

		// Reset sidebar
		this.sidebar_reset();

		// Call AJAX request
		this.api_call('form/' + this.form_id + '/rollback/', 'POST', false, function(response) {

			// Form is replaced by api_call when form_full
			if((typeof response.form !== 'undefined') && (typeof response.form_full !== 'undefined') && response.form_full) {

				$.WS_Form.this.form = response.form;
				$.WS_Form.this.data_cache_build();
			}

			// Rebuild form
			$.WS_Form.this.form_build();

			// Update rollback control
			$.WS_Form.this.sidebar_form_history_rollback_render();

			// Loader off
			$.WS_Form.this.loader_off();
		});
	}

	// Sidebar - TinyMCE - Init
	$.WS_Form.prototype.sidebar_tinymce_init = function(obj_inner) {

		if(typeof wp === 'undefined') { return false; }
		if(typeof wp.editor === 'undefined') { return false; }
		if(typeof wp.editor.remove === 'undefined') { return false; }
		if(typeof wp.editor.initialize === 'undefined') { return false; }

		$('[data-text-editor="true"]:visible', obj_inner).each(function() {

			var id = $(this).attr('id');

			var init = { 

				tinymce: { 

					wpautop: 			true,
					plugins: 			'charmap colorpicker compat3x directionality fullscreen hr image lists media paste tabfocus textcolor wordpress wpautoresize wpdialogs wpeditimage wpemoji wpgallery wplink wptextpattern wpview', 
					toolbar1: 			'formatselect bold italic | bullist numlist | blockquote | alignleft aligncenter alignright | link unlink | spellchecker | fullscreen | wp_adv',
					toolbar2: 			'strikethrough hr forecolor pastetext removeformat charmap outdent indent undo redo',
					height: 			'200px', 

					init_instance_callback: function (editor) {

						// TinyMCE restores orgVisibility before this. Clear a stuck hidden value.
						var editor_element = document.getElementById(editor.id);
						if(editor_element) { editor_element.style.visibility = ''; }

						editor.on('change input keyup', function() {

							$('#' + editor.id).val(wp.editor.getContent(editor.id)).trigger('keyup').trigger('input');
						});
					}
				},

				quicktags: true,
				mediaButtons: true
			};

			// CSS
			var css = $(this).attr('data-helper-css');
			if(css) { init.tinymce.content_css = ws_form_settings.url_ajax + 'helper/' + css + '/'; }

			// Skip a second init started before the first one finishes
			var editor_existing = (typeof window.tinymce !== 'undefined' && typeof window.tinymce.get === 'function') ? window.tinymce.get(id) : null;
			if(editor_existing && !editor_existing.initialized) { return; }

			wp.editor.remove(id);
			this.style.visibility = '';
			wp.editor.initialize(id, init)
		})
	}

	// Edit - Button - Save
	$.WS_Form.prototype.sidebar_buttons_init = function(obj, obj_outer) {

		// Init save events
		$('button[data-action="wsf-sidebar-save"]', obj_outer).on('click', function() {

			// Save
			$.WS_Form.this.object_button_save(obj, false);
		});

		// Init save and close events
		$('button[data-action="wsf-sidebar-save-close"]', obj_outer).on('click', function() {

			// Save and close
			$.WS_Form.this.object_button_save(obj, true);
		});

		// Init cancel events
		$('button[data-action="wsf-sidebar-cancel"]', obj_outer).on('click', function() {

			// Cancel
			$.WS_Form.this.object_button_cancel(obj);
		});

		// Init clone events
		$('button[data-action="wsf-sidebar-clone"]', obj_outer).on('click', function() {

			// Clone
			$.WS_Form.this.object_button_clone(obj);
		});

		// Init delete events
		$('button[data-action="wsf-sidebar-delete"]', obj_outer).on('click', function() {

			// Clone
			$.WS_Form.this.object_button_delete(obj);
		});

		// Set up key shortcuts
		$.WS_Form.this.keydown[27] = {'function': function() { $.WS_Form.this.object_button_cancel(obj); }, 'ctrl_key': false};
		$.WS_Form.this.keydown[83] = {'function': function() { $.WS_Form.this.object_button_save(obj, true); }, 'ctrl_key': true};
	}

	// Sidebar - Init conditions
	$.WS_Form.prototype.sidebar_conditions_init = function(obj_sidebar_outer) {

		if(this.sidebar_conditions.length === 0) { return true; }

		var ws_this = this;

		// Sidebar condition events
		var sidebar_condition_added = [];
		if(typeof obj_sidebar_outer.attr('data-sidebar-conditions-init') === 'undefined') {

			// Get main obj_sidebar_outer in case this is a data source obj
			if(!obj_sidebar_outer.hasClass('wsf-sidebar')) {

				obj_sidebar_outer = obj_sidebar_outer.closest('.wsf-sidebar');
			}

			for(var sidebar_conditions_index in this.sidebar_conditions) {

				if(!this.sidebar_conditions.hasOwnProperty(sidebar_conditions_index)) { continue; }

				// Get sidebar condition meta key
				var sidebar_condition = this.sidebar_conditions[sidebar_conditions_index];

				// Check type
				if(sidebar_condition.type !== 'sidebar_meta_key') { continue; }

				var sidebar_condition_meta_key = sidebar_condition.meta_key;

				// Check meta key exists
				var meta_key_selector = '[data-meta-key="' + this.esc_selector(sidebar_condition_meta_key) + '"]';
				var data_meta_key = $(meta_key_selector, obj_sidebar_outer);
				if(data_meta_key.length == 0) { continue; }

				// Ensure only one change event is added per meta key
				if(typeof sidebar_condition_added[sidebar_condition_meta_key] !== 'undefined') { continue; }
				sidebar_condition_added[sidebar_condition_meta_key] = true;

				// Create on change event
				obj_sidebar_outer.on('change input', meta_key_selector, function() { ws_this.sidebar_condition_process(obj_sidebar_outer, $(this), false); });
			}

			obj_sidebar_outer.attr('data-sidebar-conditions-init', '');
			this.sidebar_conditions_events_added = true;
		}

		// Initial run
		this.sidebar_condition_process(obj_sidebar_outer, obj_sidebar_outer, true);
	}

	// Sidebar - Condition process
	$.WS_Form.prototype.sidebar_condition_process = function(obj_sidebar_outer, obj, initial_run) {

		if(this.sidebar_conditions.length == 0) { return true; }

		// Prevent API call errors to the wrong list ID if the action is changed in the form populate sidebar
		if(obj.attr('data-meta-key') == 'form_populate_action_id') {

			$('[data-meta-key="form_populate_list_id"]', obj_sidebar_outer).val('');
		}

		var condition_result_array = [];

		// Run all conditions
		for(var sidebar_conditions_index in this.sidebar_conditions) {

			if(!this.sidebar_conditions.hasOwnProperty(sidebar_conditions_index)) { continue; }

			var sidebar_condition = this.sidebar_conditions[sidebar_conditions_index];

			var sidebar_condition_type = sidebar_condition.type;
			var sidebar_condition_logic = sidebar_condition.logic;
			var sidebar_condition_meta_key = sidebar_condition.meta_key;
			var sidebar_condition_meta_value = sidebar_condition.meta_value;
			var sidebar_condition_logic_previous = sidebar_condition.logic_previous;

			// Check type
			if(sidebar_condition_type === 'sidebar_meta_key') {

				// Get meta key obj
				var sidebar_condition_meta_key_obj = $('[data-meta-key="' + this.esc_selector(sidebar_condition_meta_key) + '"]', obj_sidebar_outer);

				// Check meta key exists
				if(!sidebar_condition_meta_key_obj.length) { continue; }
			}

			// Get meta key type
			var meta_key_config = $.WS_Form.meta_keys[sidebar_condition_meta_key];
			var sidebar_condition_meta_key_type = meta_key_config.type;

			// Get meta key to show	
			var sidebar_condition_show = sidebar_condition.show;
			var sidebar_condition_show_obj = $('[data-meta-key="' + this.esc_selector(sidebar_condition_show) + '"]', obj_sidebar_outer);
			if(!sidebar_condition_show_obj.length) { continue; }

			// Get current result
			var result = true;
			var meta_value = '';

			// Process condition
			switch(sidebar_condition_meta_key_type) {

				case 'checkbox' :

					switch(sidebar_condition_type) {

						case 'object_meta_value_form' :

							meta_value = this.get_object_meta_value(this.form, sidebar_condition_meta_key, false);
							break;

						case 'sidebar_meta_key' :

							meta_value = sidebar_condition_meta_key_obj.is(':checked');
							break;
					}


					switch(sidebar_condition_logic) {

						case '==' :

							result = meta_value;
							break;	

						case '!=' :

							result = !meta_value;
							break;	
					}

					break;

				default :

					switch(sidebar_condition_type) {

						case 'object_meta_value_form' :

							meta_value = this.get_object_meta_value(this.form, sidebar_condition_meta_key, false);
							break;

						case 'sidebar_meta_key' :

							meta_value = sidebar_condition_meta_key_obj.val();
							break;
					}

					if(meta_value === null) { meta_value = ''; }

					// Check for options_default
					if(meta_value === 'default') {

						var meta_key_config = $.WS_Form.meta_keys[sidebar_condition_meta_key];
						if(typeof meta_key_config.options_default !== 'undefined') {

							meta_value = this.get_object_meta_value(this.form, meta_key_config.options_default, '');
						}
					}

					switch(sidebar_condition_logic) {

						case '==' :

							result = (meta_value == sidebar_condition_meta_value);
							break;	

						case '!=' :

							result = (meta_value != sidebar_condition_meta_value);
							break;	

						case 'contains' :

							result = (meta_value.indexOf(sidebar_condition_meta_value) !== -1);
							break;	

						case 'contains_not' :

							result = (meta_value.indexOf(sidebar_condition_meta_value) === -1);
							break;	
					}
			}

			// Assign to result
			if(typeof condition_result_array[sidebar_condition_show] === 'undefined') {

				condition_result_array[sidebar_condition_show] = result;

			} else {

				switch(sidebar_condition_logic_previous) {

					case '||' :

						condition_result_array[sidebar_condition_show] = (condition_result_array[sidebar_condition_show] || result);
						break;

					default :

						condition_result_array[sidebar_condition_show] = (condition_result_array[sidebar_condition_show] && result);
						break;
				}
			}
		}

		// Process results
		for(sidebar_condition_show in condition_result_array) {

			var condition_result = condition_result_array[sidebar_condition_show];

			// Show / hide
			var show_obj = $('[data-meta-key="' + this.esc_selector(sidebar_condition_show) + '"]', obj_sidebar_outer).closest('.wsf-field-wrapper');

			// Show / hide object
			if(condition_result) {

				show_obj.show().removeClass('wsf-field-hidden');

			} else {

				show_obj.hide().addClass('wsf-field-hidden');
			}

			// Sidebar fieldset toggles
			this.sidebar_fieldset_toggle(show_obj);
		}

		if(!initial_run) {

			// Check if this is an element within a datagrid
			var object_data_saved = false;

			var data_grid_obj = obj.closest('.wsf-data-grid');
			if(data_grid_obj.length) {

				var data_grid_meta_key = data_grid_obj.attr('data-meta-key');

				switch(data_grid_meta_key) {


					case 'action' :

						$.WS_Form.this.action_save();
						object_data_saved = true;
						break;
				}
			}

			if(!object_data_saved) {

				// Get object data
				var object_identifier = obj.closest('[data-object]');
				var object = object_identifier.attr('data-object');
				var object_id = object_identifier.attr('data-id');
				var object_data = $.WS_Form.this.get_object_data(object, object_id, true);

				// Save sidebar
				for(var key in $.WS_Form.this.object_meta_cache) {

					if(!$.WS_Form.this.object_meta_cache.hasOwnProperty(key)) { continue; }

					// Get meta_key
					var meta_key = $.WS_Form.this.object_meta_cache[key].meta_key;

					// Update object data
					$.WS_Form.this.object_data_update_by_meta_key(object, object_data, meta_key);
				}
			}

			// Init
			var inits = ['options-action', 'repeater', 'text-editor', 'html-editor'];
			$.WS_Form.this.sidebar_inits(inits, obj_sidebar_outer);
		}
	}

	// Sidebar - Show/hide fieldsets
	$.WS_Form.prototype.sidebar_fieldset_toggle = function(obj) {

		var fieldset_obj = obj.closest('.wsf-fieldset');
		var fields_count = $('.wsf-field-wrapper', fieldset_obj).length;
		var fields_hidden = $('.wsf-field-hidden', fieldset_obj).length;

		if(fields_count == fields_hidden) {

			fieldset_obj.hide();

		} else {

			fieldset_obj.show();
		}
	}

	// Sidebar - Update placeholders
	$.WS_Form.prototype.sidebar_placeholders_init = function(obj) {

		$('[data-placeholder]', obj).each(function() {

			// Get placeholder mask
			var mask_placeholder = $(this).attr('data-placeholder');

			// Process invalid_feedback_mask
			if(mask_placeholder == '#invalid_feedback_mask') {

				// Set mask placeholder from form setting
				mask_placeholder = $.WS_Form.this.get_form_invalid_feedback_mask();
			}

			// Get label
			var label_obj = $('[data-meta-key="label"]', obj);

			// Get label value
			var label = label_obj.length ? label_obj.val() : '';

			// Parse mask_placeholder
			var placeholder = $.WS_Form.this.get_invalid_feedback_mask_parsed(mask_placeholder, label);
			if($(this).is('[data-placeholder-strip-tags], [data-meta-key="aria_label"]')) { placeholder = $.WS_Form.this.strip_html(placeholder); }

			// Set placeholder
			$(this).attr('placeholder', $.WS_Form.this.esc_attr(placeholder));
		});
	}

	// Footer - Breakpoint slider
	$.WS_Form.prototype.breakpoints = function() {

		// Build breakpoints
		var obj_breakpoints = $('#wsf-breakpoints');

		// Get current framework breakpoints
		var framework_breakpoints = this.framework.breakpoints;

		// Get icons for use with breakpoint key (0, 25, 50, 75, 100, 125, 150)
		var framework_icons = $.WS_Form.frameworks.icons;

		// Get current breakpoint
		var breakpoint = this.get_object_meta_value(this.form, 'breakpoint');

		// Reset global breakpoints array
		$.WS_Form.breakpoints = [];

		// Ensure breakpoint exists in current framework, otherwise set it to closest match to current
		var breakpoint_found = false;
		var breakpoint_diff_min = 0;
		var breakpoint_closest = 0;
		var breakpoint_slider_max = 0;
		var breakpoint_slider_value = 1;

		for(var breakpoint_key in framework_breakpoints) {

			if(!framework_breakpoints.hasOwnProperty(breakpoint_key)) { continue; }

			breakpoint_slider_max++;

			if((breakpoint_key == breakpoint) && !breakpoint_found) {

				breakpoint_found = true;
				breakpoint_slider_value = breakpoint_slider_max;

			} else {

				var breakpoint_diff = Math.abs(breakpoint_key - breakpoint);
				if((breakpoint_diff_min == 0) || (breakpoint_diff < breakpoint_diff_min)) {

					breakpoint_diff_min = breakpoint_diff;
					breakpoint_closest = breakpoint_key;
				}
			}

			// Store breakpoint
			$.WS_Form.breakpoints.push(breakpoint_key);
		}

		if(!breakpoint_found) {

			// Could not find breakpoint, so we need to set breakpoint to closet found
			breakpoint = breakpoint_closest;

			// Set object meta
			this.set_object_meta_value(this.form, 'breakpoint', breakpoint);

			// Push form
			$.WS_Form.this.form_put(false, false, true, false);
		}

		// Set on form
		var form_breakpoint_class = framework_breakpoints[breakpoint].id;
		$('#' + this.form_obj_id).attr('data-breakpoint', form_breakpoint_class);

		// Inject breakpoint framework
		obj_breakpoints.html('<div id="wsf-slider"></div>');

		// Breakpoint actions (reset + help)
		var breakpoint_kb_url = this.get_plugin_website_url('/knowledgebase/responsive-forms/', 'breakpoints');
		obj_breakpoints.append('<ul class="wsf-breakpoint-actions"><li><button type="button" data-action="wsf-reset"' + this.esc_attr_tooltip(this.language('breakpoint_reset'), 'top-right') + '>' + this.svg('undo') + '</button></li><li><a class="wsf-kb-url" href="' + this.esc_url(breakpoint_kb_url) + '" target="_blank"' + this.esc_attr_tooltip(this.language('field_kb_url'), 'top-right') + ' tabindex="-1">' + this.svg('question-circle') + '</a></li></ul>');

		// Now work on the UL
		var obj_slider = $('#wsf-slider');

		// Render each breakpoint
		var breakpoint_index = 0;

		for(var breakpoint_key in framework_breakpoints) {

			if(!framework_breakpoints.hasOwnProperty(breakpoint_key)) { continue; }

			var breakpoint = framework_breakpoints[breakpoint_key];

			// Get breakpoint icon (SVG from config)
			if(typeof framework_icons[breakpoint_key] === 'undefined') {

				var breakpoint_icon = '';

			} else {

				var breakpoint_icon = framework_icons[breakpoint_key];
			}

			// Build help text
			var breakpoint_help_text_array = [];
			if(typeof breakpoint.name !== 'undefined') { breakpoint_help_text_array.push(breakpoint.name); }
			if(typeof breakpoint.min_width !== 'undefined') { breakpoint_help_text_array.push('>= ' + breakpoint.min_width + 'px'); } else { breakpoint_help_text_array.push('> 0 px'); }
			if(typeof breakpoint.max_width !== 'undefined') { breakpoint_help_text_array.push('<= ' + breakpoint.max_width + 'px'); }
			var breakpoint_help_text = breakpoint_help_text_array.join("\n");

			// Add breakpoint to ul
			var tooltip_position = 'center';
			if(breakpoint_index === 0) { tooltip_position = 'left'; }
			if(breakpoint_index === (breakpoint_slider_max - 1)) { tooltip_position = 'right'; }
			var tooltip_attribute = 'top-' + tooltip_position;
			obj_slider.append('<span class="wsf-breakpoint"' + this.esc_attr_tooltip(breakpoint_help_text, tooltip_attribute) + ' style="' + (ws_form_settings.rtl ? 'right' : 'left') + ':' + (breakpoint_index / (breakpoint_slider_max - 1) * 100) + '%;">' + breakpoint_icon + '</span>');

			breakpoint_index++;
		}

		// Breakpoints - Slider
		$('#wsf-slider').slider({

			range: 'max',
			min: 1,
			max: breakpoint_slider_max,
			value: ws_form_settings.rtl ? (breakpoint_slider_max - (breakpoint_slider_value - 1)) : breakpoint_slider_value,

			start: function() {

				if($.WS_Form.settings_plugin.helper_columns != 'off') { $('.wsf-group:visible').addClass('wsf-column-helper'); }

				// Set dragging
				$.WS_Form.this.dragging = true;
			},

			stop: function() {

				if($.WS_Form.settings_plugin.helper_columns != 'on') { $('.wsf-group:visible').removeClass('wsf-column-helper'); }

				// Push breakpoint to API (Disable history)
				$.WS_Form.this.form_put(false, false, true, false);

				// Set dragging
				$.WS_Form.this.dragging = false;
			},

			slide: function(e, ui) {

				// Read breakpoint
				var key = $.WS_Form.breakpoints[ws_form_settings.rtl ? (breakpoint_slider_max - ui.value) : (ui.value - 1)];

				// Set breakpoint
				$.WS_Form.this.breakpoint_set(key);
			}
		});

		// Button - Reset
		$('#wsf-breakpoints [data-action="wsf-reset"]').on('click', function() {

			var buttons = [

				{label:$.WS_Form.this.language('cancel'), action:'wsf-cancel'},
				{label:$.WS_Form.this.language('reset'), action:'wsf-confirm', class:'wsf-button-danger'}
			];

			$.WS_Form.this.popover($.WS_Form.this.language('confirm_breakpoint_reset'), buttons, $(this), function() {

				$.WS_Form.this.breakpoint_reset();
			});
		});
	}

	// Breakpoints - Optimize
	$.WS_Form.prototype.breakpoint_optimize = function(object) {

		// Run through each breakpoint and tidy up data (i.e. if breakpoint size matches previous breakpoint size, delete it)
		var framework = $.WS_Form.frameworks.types[$.WS_Form.settings_plugin.framework];

		// Get current framework breakpoints
		var framework_breakpoints = framework.breakpoints;

		// Get current framework column count
		var framework_column_count = parseInt($.WS_Form.settings_plugin.framework_column_count, 10);

		// Go through breakpoints
		var column_size_value_old = 0;
		var breakpoint_index = 0;
		for(var breakpoint_key in framework_breakpoints) {

			if(!framework_breakpoints.hasOwnProperty(breakpoint_key)) { continue; }

			var breakpoint = framework_breakpoints[breakpoint_key];

			// Get breakpoint default column size
			if(breakpoint_index == 0) {

				var column_size_value_old = (typeof breakpoint.column_size_default !== 'undefined') ? (breakpoint.column_size_default == 'column_count' ? framework_column_count : breakpoint.column_size_default) : column_size_value_old;
				var offset_value_old;
			}

			// Get meta keys
			var column_size_value_key = 'breakpoint_size_' + breakpoint_key;
			var offset_value_key = 'breakpoint_offset_' + breakpoint_key;

			// Column sizes
			var column_size_value = this.get_object_meta_value(object, column_size_value_key, '', false);
			if(column_size_value != '') {

				column_size_value = parseInt(column_size_value, 10);

				if(column_size_value == column_size_value_old) {

					// Found a breakpoint column size that matches the previous value, so this meta should be deleted
					object.meta[column_size_value_key] = '';
				}

				// Remember this value for next cycle
				column_size_value_old = column_size_value;
			}

			// Offset
			var offset_value = this.get_object_meta_value(object, offset_value_key, '', false);
			if(offset_value != '') {

				offset_value = parseInt(offset_value, 10);

				if(offset_value == offset_value_old) {

					// Found a breakpoint offset that matches the previous value, so this meta should be deleted
					object.meta[offset_value_key] = '';
				}

				// Remember this value for next cycle
				offset_value_old = offset_value;
			}

			breakpoint_index++;
		}
	}

	// Footer - Breakpoint slider - Reset
	$.WS_Form.prototype.breakpoint_reset = function() {

		var framework = $.WS_Form.settings_plugin.framework;

		// Get current group
		var group_obj = $($('.wsf-group-tab.ui-tabs-active a').attr('href'));

		// Sections
		for(var object_id in this.section_data_cache) {

			if(!this.section_data_cache.hasOwnProperty(object_id)) { continue; }

			var object = this.section_data_cache[object_id];

			// Optimize
			$.WS_Form.this.breakpoint_reset_process(object);
		};

		// Fields
		for(var object_id in this.field_data_cache) {

			if(!this.field_data_cache.hasOwnProperty(object_id)) { continue; }

			var object = this.field_data_cache[object_id];

			// Optimize
			$.WS_Form.this.breakpoint_reset_process(object);
		};

		// Form build
		$.WS_Form.this.form_build();

		// Loader on
		$.WS_Form.this.loader_on();

		// Call AJAX request
		$.WS_Form.this.api_call('form/' + $.WS_Form.this.form_id + '/full/put/', 'POST', {'form': $.WS_Form.this.form, 'history_method': 'put_reset'}, function(response) {

			// Loader off
			$.WS_Form.this.loader_off();
		});
	}

	// Footer - Breakpoint slider - Set
	$.WS_Form.prototype.breakpoint_set = function(key) {

		// Get framework
		var framework = $.WS_Form.settings_plugin.framework;

		// Get breakpoint ID
		var form_data_breakpoint = $.WS_Form.frameworks.types[framework].breakpoints[key].id;

		// Set new breakpoint
		$.WS_Form.this.set_object_meta_value($.WS_Form.this.form, 'breakpoint', key);

		// Set breakpoint ID in form data-breakpoint attribute
		$('#' + $.WS_Form.this.form_obj_id).attr('data-breakpoint', form_data_breakpoint);
	};

	// Footer - Breakpoint slider - Button rendering
	$.WS_Form.prototype.breakpoint_buttons = function() {

		var can_reset = false;

		// Get current group
		var group_obj = $($('.wsf-group-tab.ui-tabs-active a').attr('href'));

		// Sections
		for(var object_id in this.section_data_cache) {

			if(!this.section_data_cache.hasOwnProperty(object_id)) { continue; }

			var object = this.section_data_cache[object_id];

			can_reset = can_reset || $.WS_Form.this.breakpoint_can_reset(object, true);
		};

		// Fields
		for(var object_id in this.field_data_cache) {

			if(!this.field_data_cache.hasOwnProperty(object_id)) { continue; }

			var object = this.field_data_cache[object_id];

			can_reset = can_reset || $.WS_Form.this.breakpoint_can_reset(object, true);
		};

		// Set buttons
		$('#wsf-breakpoints [data-action="wsf-reset"]').prop('disabled', !can_reset);
	}

	// Sidebar - Breakpoint sizes
	$.WS_Form.prototype.sidebar_breakpoint_sizes = function(obj) {

		// Init breakpoint sizes
		$('.wsf-breakpoint-sizes:not(.wsf-breakpoint-sizes-initialized)', obj).each(function(i, e) {

			$.WS_Form.this.sidebar_breakpoint_sizes_init($(this), e);
		});
	}

	// Sidebar - Breakpoint sizes - Init
	$.WS_Form.prototype.sidebar_breakpoint_sizes_init = function(obj, element) {

		var ws_this = this;

		element.render = function() {

			// Get object data
			var object = obj.attr('data-object');
			var object_id = obj.attr('data-id');
			var meta_key = obj.attr('data-meta-key');

			switch(object) {

				case 'section' :

					var object_obj = $('.wsf-section[data-id="' + ws_this.esc_selector(object_id) + '"]');
					break;

				case 'field' :

					var object_obj = $('.wsf-field-wrapper[data-id="' + ws_this.esc_selector(object_id) + '"]');
					break;
			}

			// Get object data from scratch
			var object_data = $.WS_Form.this.get_object_data(object, object_id, true);
			if(object_data === false) { $.WS_Form.this.error('error_object_data'); }

			// Get current data grid data
			var meta_value = $.WS_Form.this.get_object_meta_value(object_data, meta_key, false);
			if(meta_value === false) { $.WS_Form.this.error('error_object_meta_value'); }

			// Render HTML
			obj.html($.WS_Form.this.sidebar_breakpoint_sizes_html(object_obj, meta_key, object_data));

			// Column size selects
			$('select[data-action="wsf-column"]', obj).on('change', function() {

				// Get breakpoint
				var breakpoint = $(this).attr('data-id');

				// Get column size
				var column_size = $(this).val();

				// Get meta key
				var meta_key = 'breakpoint_size_' + breakpoint;

				if(!object_obj.length) { $.WS_Form.this.error('error_object'); } else {

					// Remove old classes
					$.WS_Form.this.column_classes_render(object_obj, object_data, false);

					// Update framework size meta
					$.WS_Form.this.set_object_meta_value(object_data, meta_key, column_size);

					// Add new classes
					$.WS_Form.this.column_classes_render(object_obj, object_data);
				}

				// Render
				element.render();
			});

			// Offset selects
			$('select[data-action="wsf-offset"]', obj).on('change', function() {

				// Get breakpoint
				var breakpoint = $(this).attr('data-id');

				// Get offset
				var offset = $(this).val();

				// Get meta key
				var meta_key = 'breakpoint_offset_' + breakpoint;

				if(!object_obj.length) { $.WS_Form.this.error('error_object'); } else {

					// Remove old classes
					$.WS_Form.this.column_classes_render(object_obj, object_data, false);

					// Update framework size meta
					$.WS_Form.this.set_object_meta_value(object_data, meta_key, offset);

					// Add new classes
					$.WS_Form.this.column_classes_render(object_obj, object_data);
				}

				// Render
				element.render();
			});

			// Reset
			$('[data-action="wsf-reset"]', obj).on('click', function() {

				var buttons = [

					{label:$.WS_Form.this.language('cancel'), action:'wsf-cancel'},
					{label:$.WS_Form.this.language('reset'), action:'wsf-confirm', class:'wsf-button-danger'}
				];

				$.WS_Form.this.popover($.WS_Form.this.language('confirm_breakpoint_reset'), buttons, $(this), function() {

					// Remove old classes
					$.WS_Form.this.column_classes_render(object_obj, object_data, false);

					// Reset
					$.WS_Form.this.breakpoint_reset_process(object_data);

					// Add new classes
					$.WS_Form.this.column_classes_render(object_obj, object_data);

					// Render
					element.render();
				});
			});

			// Set optimized button
			var can_reset = $.WS_Form.this.breakpoint_can_reset(object_data, true);

			// Render buttons
			$('[data-action="wsf-reset"]', obj).prop('disabled', !can_reset);

			// Mark as initialized
			obj.addClass('wsf-breakpoint-sizes-initialized');
		}

		// Render
		element.render();
	}

	// Sidebar - Breakpoint sizes - HTML
	$.WS_Form.prototype.sidebar_breakpoint_sizes_html = function(object_obj, meta_key, object_data) {

		var return_html = '';

		// Get selected framework
		var framework_id = $.WS_Form.settings_plugin.framework;

		// Get framework from config
		var framework = $.WS_Form.frameworks.types[framework_id];

		// Get frame work column count
		var framework_column_count = parseInt($.WS_Form.settings_plugin.framework_column_count, 10);

		// Get current framework breakpoints
		var framework_breakpoints = framework.breakpoints;

		// Get icons for use with breakpoint key (0, 25, 50, 75, 100, 125, 150)
		var framework_icons = $.WS_Form.frameworks.icons;

		var column_size_default = false;
		var offset_default = false;
		var breakpoint_index = 0;
		for(var breakpoint_key in framework_breakpoints) {

			if(!framework_breakpoints.hasOwnProperty(breakpoint_key)) { continue; }

			var breakpoint = framework_breakpoints[breakpoint_key];

			// Get breakpoint name
			var breakpoint_name = breakpoint.name;

			if(breakpoint_index == 0) {

				// Get breakpoint default column size
				var column_size_default = (typeof breakpoint.column_size_default !== 'undefined') ? (breakpoint.column_size_default == 'column_count' ? framework_column_count : breakpoint.column_size_default) : column_size_default;

				// Get breakpoint default offset size
				var offset_default = 0;
			}

			// Get column size
			var column_size_value_key = 'breakpoint_size_' + breakpoint_key;
			var column_size_value = this.get_object_meta_value(object_data, column_size_value_key, '', false);
			if(column_size_value != '') { column_size_value = parseInt(column_size_value, 10); var column_size_value_actual = column_size_value; } else { var column_size_value_actual = column_size_default; }

			// Get offset
			var offset_value_key = 'breakpoint_offset_' + breakpoint_key;
			var offset_value = this.get_object_meta_value(object_data, offset_value_key, '', false);
			if(offset_value != '') { offset_value = parseInt(offset_value, 10); var offset_value_actual = offset_value; } else { var offset_value_actual = offset_default; }

			// Work out max width
			var column_size_max = framework_column_count - offset_value;
			var offset_max = framework_column_count - column_size_value_actual;

			return_html += '<div>';

			// Get breakpoint icon (SVG from config)
			if(typeof framework_icons[breakpoint_key] === 'undefined') {

				var breakpoint_icon = '';

			} else {

				var breakpoint_icon = framework_icons[breakpoint_key];
			}

			return_html += '<span class="wsf-label">' + breakpoint_icon + this.esc_html(breakpoint_name) + '</span>';

			// Width / Offset group
			return_html += '<div class="wsf-breakpoint-width-offset">';

			// Columns
			return_html += '<div>';
			return_html += '<label class="wsf-label" for="' + this.esc_attr(column_size_value_key) + '">' + this.language('breakpoint_offset_column_width') + '</label>';

			return_html += '<select class="wsf-field wsf-column-size-select" id="' + this.esc_attr(column_size_value_key) + '" data-id="' + this.esc_attr(breakpoint_key) + '" data-action="wsf-column">';
			return_html += '<option value=""' + ((column_size_value == '') ? ' selected' : '') + '>';

			var column_size_default_description = '(' + this.language(((column_size_default == 1) ? 'breakpoint_option_column_default_singular' : 'breakpoint_option_column_default_plural'), column_size_default) + ')';

			if(ws_form_settings.rtl && (column_size_default !== false)) { return_html += column_size_default_description + ' '; }

			return_html += (breakpoint_index == 0 ? this.language('breakpoint_option_default') : this.language('breakpoint_option_inherit'));

			if(!ws_form_settings.rtl && (column_size_default !== false)) { return_html += ' ' + column_size_default_description; }

			return_html += '</option>';

			for(var i=1; i<=column_size_max; i++) {

				return_html += '<option value="' + this.esc_attr(i) + '"' + ((column_size_value === i) ? ' selected' : '') + '>' + this.language(((i == 1) ? 'breakpoint_option_column_singular' : 'breakpoint_option_column_plural'), i) + '</option>';
			}

			return_html += '</select>';

			return_html += '</div>';

			// Offset
			return_html += '<div>';
			return_html += '<label class="wsf-label" for="' + this.esc_attr(offset_value_key) + '">' + this.language('breakpoint_offset_column_offset') + '</label>';

			return_html += '<select class="wsf-field wsf-offset-select" id="' + this.esc_attr(offset_value_key) + '" data-id="' + this.esc_attr(breakpoint_key) + '" data-action="wsf-offset">';
			return_html += '<option value=""' + ((offset_value === '') ? ' selected' : '') + '>';

			var offset_default_description = '(' + this.language(((offset_default == 1) ? 'breakpoint_option_offset_default_singular' : 'breakpoint_option_offset_default_plural'), offset_default) + ')';

			if(ws_form_settings.rtl) { return_html += offset_default_description + ' '; }

			return_html += (breakpoint_index == 0 ? this.language('breakpoint_option_default') : this.language('breakpoint_option_inherit'));

			if(!ws_form_settings.rtl) { return_html += ' ' + offset_default_description; }

			return_html += '</option>';

			for(var i=0; i<=offset_max; i++) {

				return_html += '<option value="' + this.esc_attr(i) + '"' + ((offset_value === i) ? ' selected' : '') + '>' + this.language(((i == 1) ? 'breakpoint_option_offset_singular' : 'breakpoint_option_offset_plural'), i) + '</option>';
			}

			return_html += '</select>';

			return_html += '</div>';

			// /Column / Offset group
			return_html += '</div>';

			return_html += '</div>';

			// Remember column size
			if(column_size_value !== '') { column_size_default = column_size_value; }

			// Remember offset
			if(offset_value !== '') { offset_default = offset_value; }

			breakpoint_index++;
		}

		// Buttons
		return_html += '<ul class="wsf-list-inline">';
		return_html += '<li><button class="wsf-button wsf-button-small" data-action="wsf-reset">' + this.svg('undo') + ' ' + this.language('breakpoint_reset') + '</button></li>';
		return_html += '</ul>';

		return return_html;
	}

	// Breakpoints - Can reset
	$.WS_Form.prototype.breakpoint_can_reset = function(object) {

		var can_reset = false;

		// Run through each breakpoint and tidy up data (i.e. if breakpoint size matches previous breakpoint size, delete it)
		var framework = $.WS_Form.frameworks.types[$.WS_Form.settings_plugin.framework];

		// Get current framework breakpoints
		var framework_breakpoints = framework.breakpoints;

		// Get current framework column count
		var framework_column_count = parseInt($.WS_Form.settings_plugin.framework_column_count, 10);

		// Go through breakpoints
		var column_size_value_old = 0;
		var breakpoint_index = 0;
		for(var breakpoint_key in framework_breakpoints) {

			if(!framework_breakpoints.hasOwnProperty(breakpoint_key)) { continue; }

			var breakpoint = framework_breakpoints[breakpoint_key];

			// Get breakpoint default column size
			if(breakpoint_index == 0) {

				var column_size_value_old = (typeof breakpoint.column_size_default !== 'undefined') ? (breakpoint.column_size_default == 'column_count' ? framework_column_count : breakpoint.column_size_default) : column_size_value_old;
				var offset_value_old;
			}

			// Get meta keys
			var column_size_value_key = 'breakpoint_size_' + breakpoint_key;
			var offset_value_key = 'breakpoint_offset_' + breakpoint_key;

			// Column sizes
			var column_size_value = this.get_object_meta_value(object, column_size_value_key, '', false);
			if(column_size_value != '') {

				column_size_value = parseInt(column_size_value, 10);

				if(column_size_value != framework_column_count) {

					can_reset = true;
				}

				// Remember this value for next cycle
				column_size_value_old = column_size_value;
			}

			// Offset
			var offset_value = this.get_object_meta_value(object, offset_value_key, '', false);
			if(offset_value != '') {

				offset_value = parseInt(offset_value, 10);

				if(offset_value != 0) {

					can_reset = true;
				}

				// Remember this value for next cycle
				offset_value_old = offset_value;
			}

			breakpoint_index++;
		}

		return can_reset;
	}

	// Breakpoints - Reset
	$.WS_Form.prototype.breakpoint_reset_process = function(object) {

		// Run through each breakpoint and tidy up data (i.e. if breakpoint size matches previous breakpoint size, delete it)
		var framework = $.WS_Form.frameworks.types[$.WS_Form.settings_plugin.framework];

		// Get current framework breakpoints
		var framework_breakpoints = framework.breakpoints;

		// Go through breakpoints
		for(var breakpoint_key in framework_breakpoints) {

			if(!framework_breakpoints.hasOwnProperty(breakpoint_key)) { continue; }

			// Delete object metas
			object.meta['breakpoint_size_' + breakpoint_key] = '';
			object.meta['breakpoint_offset_' + breakpoint_key] = '';
		}
	}


	// Sidebar - Framework sizes
	$.WS_Form.prototype.sidebar_orientation_breakpoint_sizes = function(obj) {

		// Init data grids
		$('.wsf-orientation-breakpoint-sizes:not(.wsf-orientation-breakpoint-sizes-initialized)', obj).each(function(i, e) {

			$.WS_Form.this.sidebar_orientation_breakpoint_sizes_init($(this), e);
		});
	}

	// Sidebar - Framework sizes - Init
	$.WS_Form.prototype.sidebar_orientation_breakpoint_sizes_init = function(obj, element) {

		element.render = function() {

			// Get object data
			var object = obj.attr('data-object');
			var object_id = obj.attr('data-id');
			var meta_key = obj.attr('data-meta-key');
			var object_obj = $('.wsf-field-wrapper[data-id="' + $.WS_Form.this.esc_selector(object_id) + '"]');

			// Get object data from scratch
			var object_data = $.WS_Form.this.get_object_data(object, object_id, true);
			if(object_data === false) { $.WS_Form.this.error('error_object_data'); }

			// Get current data grid data
			var meta_value = $.WS_Form.this.get_object_meta_value(object_data, meta_key, false);
			if(meta_value === false) { $.WS_Form.this.error('error_object_meta_value'); }

			// Render HTML
			obj.html($.WS_Form.this.sidebar_orientation_breakpoint_sizes_html(object_obj, meta_key, object_data));

			// Column size selects
			$('select[data-action="wsf-column"]', obj).on('change', function() {

				// Get breakpoint
				var breakpoint = $(this).attr('data-id');

				// Get column size
				var column_size = $(this).val();

				// Get meta key
				var meta_key = 'orientation_breakpoint_size_' + breakpoint;

				if(!object_obj.length) { $.WS_Form.this.error('error_object'); } else {

					// Update framework size meta
					$.WS_Form.this.set_object_meta_value(object_data, meta_key, column_size);
				}

				// Render
				element.render();
			});

			// Reset
			$('[data-action="wsf-reset"]', obj).on('click', function() {

				var buttons = [

					{label:$.WS_Form.this.language('cancel'), action:'wsf-cancel'},
					{label:$.WS_Form.this.language('reset'), action:'wsf-confirm', class:'wsf-button-danger'}
				];

				$.WS_Form.this.popover($.WS_Form.this.language('confirm_orientation_breakpoint_reset'), buttons, $(this), function() {

					// Reset
					$.WS_Form.this.orientation_breakpoint_reset_process(object_data);

					// Render
					element.render();
				});
			});

			// Set optimized button
			var can_reset = $.WS_Form.this.orientation_breakpoint_can_reset(object_data, true);

			// Render buttons
			$('[data-action="wsf-reset"]', obj).prop('disabled', !can_reset);

			// Mark as initialized
			obj.addClass('wsf-orientation-breakpoint-sizes-initialized');
		}

		// Render
		element.render();
	}

	// Sidebar - Framework sizes - HTML
	$.WS_Form.prototype.sidebar_orientation_breakpoint_sizes_html = function(object_obj, meta_key, object_data) {

		var return_html = '';

		// Get selected framework
		var framework_id = $.WS_Form.settings_plugin.framework;

		// Get framework from config
		var framework = $.WS_Form.frameworks.types[framework_id];

		// Get frame work column count
		var framework_column_count = parseInt($.WS_Form.settings_plugin.framework_column_count, 10);

		// Get current framework breakpoints
		var framework_breakpoints = framework.breakpoints;

		// Get icons for use with breakpoint key (0, 25, 50, 75, 100, 125, 150)
		var framework_icons = $.WS_Form.frameworks.icons;

		var column_size_default = false;
		var breakpoint_index = 0;
		for(var breakpoint_key in framework_breakpoints) {

			if(!framework_breakpoints.hasOwnProperty(breakpoint_key)) { continue; }

			var breakpoint = framework_breakpoints[breakpoint_key];

			// Get breakpoint name
			var breakpoint_name = breakpoint.name;

			if(breakpoint_index == 0) {

				// Get breakpoint default column size
				var column_size_default = (typeof breakpoint.column_size_default !== 'undefined') ? (breakpoint.column_size_default == 'column_count' ? framework_column_count : breakpoint.column_size_default) : column_size_default;
			}

			// Get column size
			var column_size_value_key = 'orientation_breakpoint_size_' + breakpoint_key;
			var column_size_value = this.get_object_meta_value(object_data, column_size_value_key, '', false);
			if(column_size_value != '') { column_size_value = parseInt(column_size_value, 10); var column_size_value_actual = column_size_value; } else { var column_size_value_actual = column_size_default; }

			return_html += '<div>';

			// Get breakpoint icon (SVG from config)
			if(typeof framework_icons[breakpoint_key] === 'undefined') {

				var breakpoint_icon = '';

			} else {

				var breakpoint_icon = framework_icons[breakpoint_key];
			}

			return_html += '<span class="wsf-label">' + breakpoint_icon + this.language('orientation_breakpoint_label_width', this.esc_html(breakpoint_name)) + '</span>';

			return_html += '<select class="wsf-field wsf-column-size-select" id="' + this.esc_attr(column_size_value_key) + '" data-id="' + this.esc_attr(breakpoint_key) + '" data-action="wsf-column">';
			return_html += '<option value=""' + ((column_size_value == '') ? ' selected' : '') + '>' + (breakpoint_index == 0 ? this.language('orientation_breakpoint_option_default') : this.language('orientation_breakpoint_option_inherit'));

			if(column_size_default !== false) {

				return_html += ' (' + this.orientation_column_width_description(column_size_default, framework_column_count) + ')'; 
			}

			return_html += '</option>';

			for(var i=1; i<=framework_column_count; i++) {

				if(
					(i > (framework_column_count / 2)) &&
					(i < framework_column_count)

				) { continue; }

				var orientation_column_width_description = this.orientation_column_width_description(i, framework_column_count);
				if(orientation_column_width_description === false) { continue; }

				return_html += '<option value="' + this.esc_attr(i) + '"' + ((column_size_value === i) ? ' selected' : '') + '>' + orientation_column_width_description + '</option>';
			}

			return_html += '</select>';

			return_html += '</div>';

			// Remember column size
			if(column_size_value !== '') { column_size_default = column_size_value; }

			breakpoint_index++;
		}

		// Buttons
		return_html += '<ul class="wsf-list-inline">';
		return_html += '<li><button class="wsf-button wsf-button-small" data-action="wsf-reset">' + this.svg('undo') + ' ' + this.language('breakpoint_reset') + '</button></li>';
		return_html += '</ul>';

		return return_html;
	}

	// Breakpoints - Optimize
	$.WS_Form.prototype.orientation_column_width_description = function(columns, columns_max) {

		// Check modulus
		if((columns_max % columns) !== 0) { return false; }

		// Base description
		var column_width_description = this.language(((columns == 1) ? 'orientation_breakpoint_option_column_singular' : 'orientation_breakpoint_option_column_plural'), columns);

		// Extra description
		switch(columns / columns_max) {

			case (1) : column_width_description += this.language('orientation_breakpoint_width_full'); break;

			case (1/2) : column_width_description += this.language('orientation_breakpoint_width', '&frac12;', false); break;

			case (1/3) : column_width_description += this.language('orientation_breakpoint_width', '&frac13;', false); break;
			case (2/3) : column_width_description += this.language('orientation_breakpoint_width', '&frac23;', false); break;

			case (1/4) : column_width_description += this.language('orientation_breakpoint_width', '&frac14;', false); break;
			case (3/4) : column_width_description += this.language('orientation_breakpoint_width', '&frac34;', false); break;

			case (1/5) : column_width_description += this.language('orientation_breakpoint_width', '&frac15;', false); break;
			case (2/5) : column_width_description += this.language('orientation_breakpoint_width', '&frac25;', false); break;
			case (3/5) : column_width_description += this.language('orientation_breakpoint_width', '&frac35;', false); break;
			case (4/5) : column_width_description += this.language('orientation_breakpoint_width', '&frac45;', false); break;

			case (1/6) : column_width_description += this.language('orientation_breakpoint_width', '&frac16;', false); break;
			case (5/6) : column_width_description += this.language('orientation_breakpoint_width', '&frac56;', false); break;
		}

		return column_width_description;
	}

	// Breakpoints - Optimize
	$.WS_Form.prototype.orientation_breakpoint_optimize = function(object) {

		// Run through each breakpoint and tidy up data (i.e. if breakpoint size matches previous breakpoint size, delete it)
		var framework = $.WS_Form.frameworks.types[$.WS_Form.settings_plugin.framework];

		// Get current framework breakpoints
		var framework_breakpoints = framework.breakpoints;

		// Get current framework column count
		var framework_column_count = parseInt($.WS_Form.settings_plugin.framework_column_count, 10);

		// Go through breakpoints
		var column_size_value_old = 0;
		var breakpoint_index = 0;
		for(var breakpoint_key in framework_breakpoints) {

			if(!framework_breakpoints.hasOwnProperty(breakpoint_key)) { continue; }

			var breakpoint = framework_breakpoints[breakpoint_key];

			// Get breakpoint default column size
			if(breakpoint_index == 0) {

				var column_size_value_old = (typeof breakpoint.column_size_default !== 'undefined') ? (breakpoint.column_size_default == 'column_count' ? framework_column_count : breakpoint.column_size_default) : column_size_value_old;
			}

			// Get meta keys
			var column_size_value_key = 'orientation_breakpoint_size_' + breakpoint_key;

			// Column sizes
			var column_size_value = this.get_object_meta_value(object, column_size_value_key, '', false);
			if(column_size_value != '') {

				column_size_value = parseInt(column_size_value, 10);

				if(column_size_value == column_size_value_old) {

					// Found a breakpoint column size that matches the previous value, so this meta should be deleted
					object.meta[column_size_value_key] = '';
				}

				// Remember this value for next cycle
				column_size_value_old = column_size_value;
			}

			breakpoint_index++;
		}
	}

	// Breakpoints - Can reset
	$.WS_Form.prototype.orientation_breakpoint_can_reset = function(object) {

		var can_reset = false;

		// Run through each breakpoint and tidy up data (i.e. if breakpoint size matches previous breakpoint size, delete it)
		var framework = $.WS_Form.frameworks.types[$.WS_Form.settings_plugin.framework];

		// Get current framework breakpoints
		var framework_breakpoints = framework.breakpoints;

		// Get current framework column count
		var framework_column_count = parseInt($.WS_Form.settings_plugin.framework_column_count, 10);

		// Go through breakpoints
		var column_size_value_old = 0;
		var breakpoint_index = 0;
		for(var breakpoint_key in framework_breakpoints) {

			if(!framework_breakpoints.hasOwnProperty(breakpoint_key)) { continue; }

			var breakpoint = framework_breakpoints[breakpoint_key];

			// Get breakpoint default column size
			if(breakpoint_index == 0) {

				var column_size_value_old = (typeof breakpoint.column_size_default !== 'undefined') ? (breakpoint.column_size_default == 'column_count' ? framework_column_count : breakpoint.column_size_default) : column_size_value_old;
			}

			// Get meta keys
			var column_size_value_key = 'orientation_breakpoint_size_' + breakpoint_key;

			// Column sizes
			var column_size_value = this.get_object_meta_value(object, column_size_value_key, '', false);
			if(column_size_value != '') {

				column_size_value = parseInt(column_size_value, 10);

				if(column_size_value != framework_column_count) {

					can_reset = true;
				}

				// Remember this value for next cycle
				column_size_value_old = column_size_value;
			}

			breakpoint_index++;
		}

		return can_reset;
	}

	// Breakpoints - Reset
	$.WS_Form.prototype.orientation_breakpoint_reset_process = function(object) {

		// Run through each breakpoint and tidy up data (i.e. if breakpoint size matches previous breakpoint size, delete it)
		var framework = $.WS_Form.frameworks.types[$.WS_Form.settings_plugin.framework];

		// Get current framework breakpoints
		var framework_breakpoints = framework.breakpoints;

		// Go through breakpoints
		for(var breakpoint_key in framework_breakpoints) {

			if(!framework_breakpoints.hasOwnProperty(breakpoint_key)) { continue; }

			// Delete object metas
			object.meta['orientation_breakpoint_size_' + breakpoint_key] = '';
		}
	}

	// Sidebar - Select2
	$.WS_Form.prototype.sidebar_select2 = function(obj) {

		var ws_this = this;

		$('select[data-wsf-select2]:not([data-wsf-select2-on-mousedown]):not([data-select-ajax-method-search])', obj).each(function() {

			ws_this.sidebar_select2_create($(this));
		});

		$('select[data-wsf-select2][data-wsf-select2-on-mousedown]:not([data-select-ajax-method-search])', obj).each(function(e) {

			var select_obj = $(this);

			select_obj.on('mousedown', function(e) {

				e.preventDefault();
				ws_this.sidebar_select2_create($(this));

				setTimeout(function() {

					select_obj.select2('open');
				}, 0);
			});

			select_obj.on('select2:close', function() {

				ws_this.sidebar_select2_destroy($(this));
			});
		});
	}

	// Sidebar - Select2 - Create
	$.WS_Form.prototype.sidebar_select2_create = function(obj) {

		// Get language
		var locale = ws_form_settings.locale_user;
		var language = locale.substring(0, 2);

		var config = {

			// Add clear icon
			allowClear: true,

			// Placeholder
			placeholder: (typeof obj.attr('placeholder') !== 'undefined') ? obj.attr('placeholder') : '',

			// Language
			language: language,

			// CSS
			selectionCssClass: 'wsf-select2-selection',
			dropdownCssClass: 'wsf-select2-dropdown',

			// Escape sidebar / repeater overflow so the menu is not clipped
			dropdownParent: $(document.body)
		};

		obj.select2(config);

		// Open event
		obj.on('select2:open', function (e) {

			var search_field_obj = $('.select2-container--open .select2-search__field');

			if(search_field_obj.length) {

				search_field_obj.get(0).focus();
			}
		});
	}

	// Sidebar - Select2 - Create
	$.WS_Form.prototype.sidebar_select2_destroy = function(obj) {

		if(obj.hasClass('select2-hidden-accessible')) {

			obj.select2('destroy');
		}
	}

	// Sidebar - Select2 AJAX
	$.WS_Form.prototype.sidebar_select2_ajax = function(obj) {

		var ws_this = this;

		// Get field ID
		var field_id = obj.closest('.wsf-sidebar[data-id]').attr('data-id');

		// Get data meta keys
		var data_meta_keys = [];
		var data_select_ajax_ids = [];
		$('select[data-wsf-select2][data-select-ajax-method-search]', obj).each(function() {

			// Get meta_value
			var data_meta_key = $(this).attr('data-meta-key');
			if(typeof data_meta_keys[data_meta_key] === 'undefined') {

				data_meta_keys[data_meta_key] = $(this).attr('data-select-ajax-method-cache');
			}

			var data_select_ajax_id = $(this).attr('data-select-ajax-id');
			if(data_select_ajax_id) {

				data_select_ajax_ids = data_select_ajax_ids.concat(data_select_ajax_id.split(','));
			}
		});

		for(var data_meta_key in data_meta_keys) {

			if(!data_meta_keys.hasOwnProperty(data_meta_key)) { continue; }

			var select_ajax_method_cache = data_meta_keys[data_meta_key];

			// Build select_ajax_cache_id
			var select_ajax_cache_id = data_meta_key + '_' + field_id;

			// Store result to cache
			if(!select_ajax_method_cache) {

				ws_this.select_ajax_cache[select_ajax_cache_id] = [];

				// Process select AJAX without caching
				ws_this.sidebar_select2_ajax_process(obj, data_meta_key, select_ajax_cache_id);

			} else {

				if(typeof ws_this.select_ajax_cache[select_ajax_cache_id] === 'undefined') {

					var params = {

						form_id: 	ws_this.form_id,
						meta_key: 	data_meta_key,
						ids: 		data_select_ajax_ids
					};

					// Call AJAX request
					$.WS_Form.this.api_call('select2/' + select_ajax_method_cache, 'POST', params, function(response) {

						ws_this.loader_off();

						// Store result to cache
						ws_this.select_ajax_cache[select_ajax_cache_id] = response;

						// Process select AJAX
						ws_this.sidebar_select2_ajax_process(obj, data_meta_key, select_ajax_cache_id);
					});

				} else {

					// Process select AJAX without caching
					ws_this.sidebar_select2_ajax_process(obj, data_meta_key, select_ajax_cache_id);
				}
			}
		}
	}

	// Sidebar - Select2 AJAX
	$.WS_Form.prototype.sidebar_select2_ajax_process = function(obj, data_meta_key, select_ajax_cache_id) {

		var ws_this = this;

		// Get language
		var locale = ws_form_settings.locale_user;
		var language = locale.substring(0, 2);

		// Init select2 AJAX
		$('select[data-wsf-select2][data-meta-key="' + this.esc_selector(data_meta_key) + '"]', obj).each(function() {

			var select_ajax_method_search = $(this).attr('data-select-ajax-method-search');
			var select_ajax_placeholder = $(this).attr('data-select-ajax-placeholder');

			var config = {

				ajax: {

					// AJAX URL
					url: ws_form_settings.url_ajax + 'select2/' + select_ajax_method_search,

					// Data type of JSON
					dataType: 'json',

					// Modify request
					data: function(params) {

						// Add WP REST API Authentication
						params._wpnonce = ws_form_settings.x_wp_nonce;
						return params;
					},

					// Add call delay
					delay: 250,

					// Enable caching
					cache: true
				},

				// Minimum input length
				minimumInputLength: 1,

				// Add clear icon
				allowClear: true,

				// Placeholder
				placeholder: select_ajax_placeholder,

				// Language
				language: language,

				// CSS
				selectionCssClass: 'wsf-select2-selection',
				dropdownCssClass: 'wsf-select2-dropdown',

				// Escape sidebar / repeater overflow so the menu is not clipped
				dropdownParent: $(document.body)
			};

			// Get default value from cache
			var select_ajax_id = $(this).attr('data-select-ajax-id');
			var select_ajax_cache = ws_this.select_ajax_cache[select_ajax_cache_id];
			if((typeof select_ajax_id !== 'undefined') && (select_ajax_cache !== false)) {

				config.data = [];

				var select_ajax_id_array = select_ajax_id.split(',');

				for(var select_ajax_id_array_index in select_ajax_id_array) {

					if(!select_ajax_id_array.hasOwnProperty(select_ajax_id_array_index)) { continue; }

					var select_ajax_id = select_ajax_id_array[select_ajax_id_array_index];

					var option_text = (typeof select_ajax_cache[select_ajax_id] !== 'undefined') ? select_ajax_cache[select_ajax_id] : false;
					if(option_text !== false) {

						config.data.push({ id: select_ajax_id, text: option_text, selected: true });
					}
				}
			}

			// Add selection to select AJAX cache
			if((typeof $(this).select2 === 'function') && select_ajax_method_search) {

				$(this).select2(config);

				// Select event
				$(this).on('select2:select', function (e) {

					var id = e.params.data.id;
					var text = e.params.data.text;
					var data_meta_key = $(this).attr('data-meta-key');
					ws_this.select_ajax_cache[select_ajax_cache_id][id] = text;
				});

				// Autofocus
				$(this).on('select2:open', function (e) {

					var search_field_obj = $('.select2-container--open .select2-search__field');

					if(search_field_obj.length) {

						search_field_obj.get(0).focus();
					}
				});
			}
		});
	}

	// Data grid
	$.WS_Form.prototype.data_grid_html = function(meta_key, meta_value, data_source_id, read_only, bulk_action_row_ids, object, object_id) {

		// Check data grid object
		if(typeof meta_value !== 'object') { return ''; }
		if(typeof meta_value.columns === 'undefined') { this.error('error_data_grid_columns'); }
		if(typeof meta_value.groups === 'undefined') { this.error('error_data_grid_groups'); }
		if(typeof meta_value.rows_per_page === 'undefined') { this.error('error_data_grid_rows_per_page'); }
		if(typeof data_source_id === 'undefined') { data_source_id = ''; }
		if(typeof bulk_action_row_ids === 'undefined') { bulk_action_row_ids = false; }

		// Get columns and rows
		var columns = meta_value.columns;
		var groups = meta_value.groups;
		var rows_per_page = meta_value.rows_per_page;

		// Get meta key config
		var meta_key_config = $.WS_Form.meta_keys[meta_key];

		// Are groups enabled?
		var groups_group = meta_key_config.groups_group;

		// Conditional?
		var conditional = ((typeof meta_key_config.conditional !== 'undefined') && meta_key_config.conditional);

		// Upload / download?
		var upload_download = (typeof meta_key_config.upload_download !== 'undefined') && meta_key_config.upload_download;

		// Data source
		var data_source = (typeof meta_key_config.data_source !== 'undefined') && meta_key_config.data_source;

		// Sub type (e.g. Conditions / Actions sidebars)
		var meta_key_type_sub = (typeof meta_key_config.type_sub !== 'undefined') ? meta_key_config.type_sub : false;

		// Conditions / Actions: hide group tabs (sidebar primary tab already labels them).
		// Do not key off groups_group alone — other grids (e.g. datalist) also set that false.
		var hide_group_tabs = (
			(meta_key_type_sub === 'conditional') ||
			(meta_key_type_sub === 'action')
		);

		// Overrides
		if(typeof rows_per_page_override !== 'undefined') { rows_per_page = rows_per_page_override; }

		// Get counts
		var column_count = columns.length;
		var group_count = groups.length;

		var return_html = '';

		// Data source
		if(data_source) {

			// Div for injecting data source meta keys into
			return_html += '<div id="wsf-data-source-meta"></div>';
		}

		// Groups wrapper
		return_html += '<div class="wsf-field-wrapper wsf-data-grid-groups">';

		// Build group tabs + options
		var tabs_html = '';
		var options_html = '';

		if(!hide_group_tabs) {

			tabs_html += '<ul class="wsf-data-grid-group-tabs">';

			for(var group_index in groups) {

				if(!groups.hasOwnProperty(group_index)) { continue; }
				if(typeof groups[group_index] === 'function') { continue; }

				var group = groups[group_index];
				var group_label = group.label;

				tabs_html += '<li class="wsf-data-grid-group-tab' + ((group_count == 1) ? ' ui-state-active' : '') + '">';
				tabs_html += '<a href="' + this.esc_url('#wsf-data-grid-group-' + group_index) + '">' + this.esc_html(group_label) + '</a>';

				if(!read_only && group_count > 1) {
					tabs_html += '<div data-action="wsf-data-grid-group-delete"' + this.esc_attr_tooltip(this.language('data_grid_group_delete'), 'top-center') + '>' + this.svg('delete-circle') + '</div>';
				}

				tabs_html += '</li>';
			}

			if(!read_only && groups_group) {

				// Add group
				tabs_html += '<li class="wsf-ui-cancel" data-action="wsf-data-grid-group-add"><div' + this.esc_attr_tooltip(this.language('data_grid_group_add'), 'top-center') + '>' + this.svg('plus-circle') + '</div></li>';
			}

			tabs_html += "</ul>\n\n";
		}

		// Icon array
		var li_array = [];

		// Upload/download?
		if(upload_download) {

			// Upload CSV
			if(!read_only) {

				li_array.push('<li><div data-action="wsf-data-grid-upload"' + this.esc_attr_tooltip(this.language('data_grid_group_upload_csv'), 'bottom-right') + '>' + this.svg('upload') + '</div><input type="file" class="wsf-file-upload" id="wsf-data-grid-upload-file" accept=".csv"/></li>');
			}

			// Download CSV
			li_array.push('<li><div data-action="wsf-data-grid-download"' + this.esc_attr_tooltip(this.language('data_grid_group_download_csv'), 'bottom-right') + '>' + this.svg('download') + '</div></li>');
		}

		// Compatibility
		if((typeof meta_key_config.compatibility_url !== 'undefined') && $.WS_Form.settings_plugin.helper_compatibility) {

			li_array.push('<li><div class="wsf-data-grid-compatibility"' + this.esc_attr_tooltip(this.language('field_compatibility'), 'bottom-right') + '><a class="wsf-compatibility" href="' + this.esc_url(meta_key_config.compatibility_url) + '" target="_blank" tabindex="-1">' + this.svg('markup') + '</a></div></li>');
		}

		// Variable helper (not shown on Conditions / Actions — those grids have no insert target)
		if(
			!hide_group_tabs &&
			(typeof meta_key_config.variable_helper !== 'undefined') &&
			meta_key_config.variable_helper
		) {

			li_array.push('<li><div data-action="wsf-variable-helper"' + this.esc_attr_tooltip(this.language('variable_helper'), 'bottom-right') + '>' + this.svg('hash') + '</div></li>');
		}

		// Knowledge base (far right)
		if((typeof meta_key_config.kb_url !== 'undefined') && meta_key_config.kb_url) {

			var data_grid_kb_href = this.get_plugin_website_url(meta_key_config.kb_url, 'sidebar');
			li_array.push('<li><a class="wsf-kb-url" href="' + this.esc_url(data_grid_kb_href) + '" target="_blank"' + this.esc_attr_tooltip(this.language('field_kb_url'), 'bottom-right') + ' tabindex="-1">' + this.svg('question-circle') + '</a></li>');
		}

		if(li_array.length) { options_html = '<ul class="wsf-data-grid-options">' + li_array.join('') + '</ul>'; }

		// Omit empty wrapper (Conditions / Actions have no tabs or options)
		if(tabs_html || options_html) {

			return_html += '<div class="wsf-data-grid-group-tabs-wrapper">' + tabs_html + options_html + '</div>\n\n';
		}

		// Build each group
		for(var group_index in groups) {

			if(!groups.hasOwnProperty(group_index)) { continue; }
			if(typeof groups[group_index] === 'function') { continue; }

			var group = groups[group_index];
			return_html += this.data_grid_html_group(group, group_index, columns, rows_per_page, meta_key, read_only, bulk_action_row_ids, object, object_id);

			if(!groups_group) { break; }
		}

		if(upload_download) {

			// Data upload-csv
			return_html += '<div class="wsf-data-grid-upload-csv-window"><div class="wsf-data-grid-upload-csv-window-content"><div class="wsf-object-upload-intro"><div class="wsf-object-upload-icon" aria-hidden="true">' + this.svg('upload') + '</div><h1>' + this.language('drop_zone_data_grid') + '</h1></div><div class="wsf-uploads"></div></div></div>';
		}

		return_html += '</div>';

		return return_html;
	}

	// Data grid - Group
	$.WS_Form.prototype.data_grid_html_group = function(group, group_index, columns, rows_per_page, meta_key, read_only, bulk_action_row_ids, object, object_id) {

		// Group - Options
		var meta_key_config = $.WS_Form.meta_keys[meta_key];

		// Get current page
		var page = parseInt(group.page, 10);

		// Get row count
		if(typeof group.rows === 'undefined') { group.rows = []; }
		var rows = group.rows;
		var row_count = rows.length;

		// Support attributes
		var row_default = ((typeof meta_key_config.row_default !== 'undefined') ? meta_key_config.row_default : false);
		var row_disabled = read_only ? false : ((typeof meta_key_config.row_disabled !== 'undefined') ? meta_key_config.row_disabled : false);
		var row_required = ((typeof meta_key_config.row_required !== 'undefined') ? meta_key_config.row_required : false);
		var row_hidden = read_only ? false : ((typeof meta_key_config.row_hidden !== 'undefined') ? meta_key_config.row_hidden : false);

		// Group settings
		var groups_label = (typeof meta_key_config.groups_label !== 'undefined') ? meta_key_config.groups_label : true;
		var groups_label_label = (typeof meta_key_config.groups_label_label !== 'undefined') ? meta_key_config.groups_label_label : this.language('data_grid_groups_label');

		var groups_label_render = (typeof meta_key_config.groups_label_render !== 'undefined') ? meta_key_config.groups_label_render : true;
		var groups_label_render_label = (typeof meta_key_config.groups_label_render_label !== 'undefined') ? meta_key_config.groups_label_render_label : this.language('data_grid_groups_label_render');

		var groups_group = (typeof meta_key_config.groups_group !== 'undefined') ? meta_key_config.groups_group : true;
		var groups_group_label = (typeof meta_key_config.groups_group_label !== 'undefined') ? meta_key_config.groups_group_label : this.language('data_grid_groups_group');

		var groups_disabled = (typeof meta_key_config.groups_disabled !== 'undefined') ? meta_key_config.groups_disabled : true;
		var groups_auto_group = (typeof meta_key_config.groups_auto_group !== 'undefined') ? meta_key_config.groups_auto_group : false;
		var group_settings_show = groups_label || groups_auto_group || groups_group || groups_disabled;

		var rows_randomize = (typeof meta_key_config.rows_randomize !== 'undefined') ? meta_key_config.rows_randomize : false;

		// Build table
		var return_html = '<div id="wsf-data-grid-group-' + this.esc_attr(group_index) + '" class="wsf-data-grid-group" data-group-index="' + this.esc_attr(group_index) + '">';

		// Table
		return_html += '<div class="wsf-data-grid-table-outer"><div class="wsf-data-grid-table-inner"><table class="wsf-data-grid-table"><thead>';

		return_html += this.data_grid_html_row_header(columns, group_index, row_default, row_disabled, row_required, row_hidden, meta_key, read_only, object, object_id);

		return_html += '</thead><tbody>';

		// Build each row
		for(var row_index = (page * rows_per_page); ((row_index < row_count) && ((rows_per_page == 0) || (row_index < ((page + 1) * rows_per_page)))); row_index++) {

			return_html += this.data_grid_html_row(rows[row_index], group_index, row_index, row_default, row_disabled, row_required, row_hidden, meta_key, read_only, bulk_action_row_ids);
		}

		return_html += "</tbody></table>";

		return_html += '</div>';

		// Row - Add
		if(!read_only) {

			return_html += '<div data-action="wsf-data-grid-row-add"><div' + this.esc_attr_tooltip(this.language('data_grid_row_add'), 'left') + '>' + this.svg('plus-circle') + '</div></div>';
		}

		// Table - Outer/Inner
		return_html += "</div>";

		// Group - Pagination
		return_html += '<ul class="wsf-data-grid-pagination"></ul>';

		// Footer
		return_html += '<ul class="wsf-data-grid-footer wsf-list-inline">';

		if(!read_only) {

			// Bulk actions
			return_html += '<li>';

			var bulk_action_id = 'wsf-data-grid-bulk-action-' + object + '-' + object_id + '-' + meta_key + '-' + group_index;

			return_html += '<label class="wsf-label wsf-label-small" for="' + this.esc_attr(bulk_action_id) + '">' + this.language('data_grid_row_bulk_actions') + '</label>';

			return_html += '<div class="wsf-field-inline">';
			return_html += '<select id="' + this.esc_attr(bulk_action_id) + '" class="wsf-field wsf-field-small">';
			return_html += '<option value="">' + this.language('data_grid_row_bulk_actions_select') + "</option>";

			// Group - Bulk action - Default
			if(row_default) {
				return_html += '<option value="default">' + this.language('data_grid_row_bulk_actions_default') + "</option>";
				return_html += '<option value="default_off">' + this.language('data_grid_row_bulk_actions_default_off') + "</option>";
			}

			// Group - Bulk action - Required
			if(row_required) {
				return_html += '<option value="required">' + this.language('data_grid_row_bulk_actions_required') + "</option>";
				return_html += '<option value="required_off">' + this.language('data_grid_row_bulk_actions_required_off') + "</option>";
			}

			// Group - Bulk action - Disabled
			if(row_disabled) {
				return_html += '<option value="disabled">' + this.language('data_grid_row_bulk_actions_disabled') + "</option>";
				return_html += '<option value="disabled_off">' + this.language('data_grid_row_bulk_actions_disabled_off') + "</option>";
			}

			// Group - Bulk action - Hidden
			if(row_hidden) {
				return_html += '<option value="hidden">' + this.language('data_grid_row_bulk_actions_hidden') + "</option>";
				return_html += '<option value="hidden_off">' + this.language('data_grid_row_bulk_actions_hidden_off') + "</option>";
			}

			// Group - Bulk action - Delete
			return_html += '<option value="delete">' + this.language('data_grid_row_bulk_actions_delete') + "</option>";

			return_html += '</select>';
			return_html += '<button class="wsf-button wsf-button-primary wsf-button-small" data-action="wsf-data-grid-bulk-action" disabled>' + this.language('data_grid_row_bulk_actions_apply') + "</button>";
			return_html += '</div>'

			return_html += '</li>'
		}

		// Data grid - Rows per page
		return_html += '<li>';

		var rows_per_page_id = 'wsf-data-grid-rows-per-page-' + object + '-' + object_id + '-' + meta_key + '-' + group_index;

		return_html += '<label class="wsf-label wsf-label-small" for="' + this.esc_attr(rows_per_page_id) + '">' + this.language('data_grid_rows_per_page') + '</label>';
		return_html += '<div class="wsf-field-inline">';
		return_html += '<select id="' + this.esc_attr(rows_per_page_id) + '" class="wsf-field wsf-field-small">';
		return_html += '<option value="0">' + this.language('data_grid_rows_per_page_0') + '</option>';

		// Render rows per page options
		var rows_per_page_options = $.WS_Form.settings_form.data_grid.rows_per_page_options;

		for(var key in rows_per_page_options) {

			if(!rows_per_page_options.hasOwnProperty(key)) { continue; }

			return_html += '<option value="' + this.esc_attr(key) + '"' + (key == rows_per_page ? ' selected' : '') + '>' + this.esc_html(rows_per_page_options[key]) + '</option>';
		}

		return_html += '</select>';
		return_html += '<button class="wsf-button wsf-button-primary wsf-button-small" data-action="wsf-data-grid-rows-per-page" disabled>' + this.language('data_grid_rows_per_page_apply') + '</button>';
		return_html += '</div>'

		return_html += '</li>'

		if(!read_only && group_settings_show) {

			// Group - Settings - Open
			return_html += '<li class="wsf-flex-none"><div data-action="wsf-data-grid-settings"' + this.esc_attr_tooltip(this.language('data_grid_settings'), 'top-right') + '>' + this.svg('settings') + '</div></li>';
		}

		return_html += '</ul>'

		if(!read_only && group_settings_show) {

			return_html += '<div class="wsf-data-grid-settings-wrapper">';

			return_html += '<div class="wsf-data-grid-settings">';

			// Group - Settings - Label
			if(groups_label) {

				return_html += '<label for="wsf-data-grid-group-label-' + this.esc_attr(group_index) + '" class="wsf-label">' + this.esc_html(groups_label_label) + '</label>';
				return_html += '<input type="text" id="wsf-data-grid-group-label-' + this.esc_attr(group_index) + '" class="wsf-field" data-text="label" value="' + this.esc_attr(group.label) + "\" maxlength=\"1024\" />";
			}

			// Group - Settings - Group (optgroup / fieldset)
			if(groups_group) {

				return_html += '<input type="checkbox" id="wsf-data-grid-mask_group-' + this.esc_attr(group_index) + '" class="wsf-field" data-children="wsf-data-grid-groups-group-' + this.esc_attr(group_index) + '" data-checkbox="mask_group"' + (group.mask_group ? ' checked' : '') + " />";
				return_html += '<label for="wsf-data-grid-mask_group-' + this.esc_attr(group_index) + '" class="wsf-label">' + this.esc_html(groups_group_label) + '</label>';
			}

			return_html += '<div id="wsf-data-grid-groups-group-' + this.esc_attr(group_index) + '" class="wsf-field-indent">';

			// Group - Settings - Label - Render
			if(groups_label && groups_label_render) {

				return_html += '<input type="checkbox" id="wsf-data-grid-group-label-render-' + this.esc_attr(group_index) + '" class="wsf-field" data-checkbox="label_render"' + (group.label_render ? ' checked' : '') + " />";
				return_html += '<label for="wsf-data-grid-group-label-render-' + this.esc_attr(group_index) + '" class="wsf-label">' + this.esc_html(groups_label_render_label) + '</label>';
			}

			// Group - Settings - Disabled
			if(groups_disabled) {

				return_html += '<input type="checkbox" id="wsf-data-grid-disabled-' + this.esc_attr(group_index) + '" class="wsf-field" data-checkbox="disabled"' + (group.disabled ? ' checked' : '') + " />";
				return_html += '<label for="wsf-data-grid-disabled-' + this.esc_attr(group_index) + '" class="wsf-label">' + this.language('data_grid_group_disabled') + '</label>';
			}

			return_html += '</div>';

			// Group - Settings - Auto Group
			if(groups_auto_group) {

				return_html += '<label for="wsf-data-grid-auto-group-' + this.esc_attr(group_index) + '" class="wsf-label">' + this.language('data_grid_group_auto_group') + '</label>';
				return_html += '<select id="wsf-data-grid-auto-group-' + this.esc_attr(group_index) + '" class="wsf-field" data-action="wsf-data-grid-auto-group"></select>';
			}

			// /Settings
			return_html += '</div>';

			// /Settings wrapper
			return_html += '</div>';
		}

		// /Group
		return_html += "</div>\n\n";

		return return_html;
	}

	// Data grid - Header row
	$.WS_Form.prototype.data_grid_html_row_header = function(columns, group_index, row_default, row_disabled, row_required, row_hidden, meta_key, read_only, object, object_id) {

		// Get meta key config
		var meta_key_config = $.WS_Form.meta_keys[meta_key];

		// Config
		var max_columns = ((typeof meta_key_config.max_columns !== 'undefined') ? meta_key_config.max_columns : 0);
		var type_sub = (typeof meta_key_config.type_sub !== 'undefined') ? meta_key_config.type_sub : false;
		var read_only_header = (typeof meta_key_config.read_only_header !== 'undefined') ? meta_key_config.read_only_header : false;

		// Build data grid header row HTML
		var return_html = '<tr>'

		if(!read_only) {

			// Row ID
			var row_id = 'wsf-data-grid-bulk-' + meta_key + '-' + group_index;

			// Spacer - Sort
			return_html += '<th data-fixed-sort class="wsf-data-grid-icon"></th>';

			// Spacer - Bulk action select all
			return_html += '<th data-fixed-select class="wsf-data-grid-checkbox"' + this.esc_attr_tooltip(this.language('data_grid_row_bulk_select_all'), 'right') + '><input id="' + this.esc_attr(row_id) + '" class="wsf-field" data-action="wsf-data-grid-row-select-all" type="checkbox" /><label for="' + this.esc_attr(row_id) + '" class="wsf-label"></label></th>'
		}

		var column_count = 0;
		for(var key in columns) {

			if(!columns.hasOwnProperty(key)) { continue; }
			if(typeof columns[key] === 'function') { continue; }

			var column = columns[key];
			var column_id = column.id;
			var column_name = column.label;

			var column_label_id = 'wsf-data-grid-column-label-' + object + '-' + object_id + '-' + meta_key + '-' + group_index + '-' + key;

			return_html += '<th><input type="text" id="' + this.esc_attr(column_label_id) + '" class="wsf-field wsf-field-small" data-id="' + this.esc_attr(column_id) + '" data-column="' + this.esc_attr(key) + '" data-action="wsf-data-grid-column-label" value="' + this.esc_attr(column_name) + '"' + ((read_only || read_only_header) ? ' readonly' : '') + '/>';

			if(!read_only && (columns.length > 1) && ((max_columns > 1) || (max_columns == 0))) {

				return_html += '<div data-action="wsf-data-grid-column-delete" data-id="' + this.esc_attr(column_id) + '"' + this.esc_attr_tooltip(this.language('data_grid_column_delete'), 'bottom-center') + '>' + this.svg('delete-circle') + '</div>';
			}

			return_html += '</th>';

			// Max columns
			column_count++;
			if((max_columns > 0) && (column_count == max_columns)) { break; }
		}

		// Sub type edit
		if(type_sub !== false) {

			return_html += '<th data-fixed-icon></th>';
			return_html += '<th data-fixed-icon></th>';
		}

		// Supported attributes
		if(type_sub !== false) { return_html += '<th data-fixed-icon></th>'; }
		if(row_default) { return_html += '<th data-fixed-icon></th>'; }
		if(row_required) { return_html += '<th data-fixed-icon></th>'; }
		if(row_disabled) { return_html += '<th data-fixed-icon></th>'; }
		if(row_hidden) { return_html += '<th data-fixed-icon></th>'; }

		if(
			!read_only &&
			((max_columns == 0) || (columns.length < max_columns))
		) {

			// Spacer - Add column
			return_html += '<th data-fixed-icon><div data-action="wsf-data-grid-column-add"' + this.esc_attr_tooltip(this.language('data_grid_column_add'), 'top-right') + '>' + this.svg('plus-circle') + '</div></th>';
		}

		return_html += '</tr>';

		return return_html;
	}

	// Data grid - Row
	$.WS_Form.prototype.data_grid_html_row = function(row, group_index, row_index, row_default, row_disabled, row_required, row_hidden, meta_key, read_only, bulk_action_row_ids) {

		// Get meta key config
		var meta_key_config = $.WS_Form.meta_keys[meta_key];

		// Config
		var max_columns = ((typeof meta_key_config.max_columns !== 'undefined') ? meta_key_config.max_columns : 0);
		var type_sub = (typeof meta_key_config.type_sub !== 'undefined') ? meta_key_config.type_sub : false;
		var conditional = ((typeof meta_key_config.conditional !== 'undefined') && meta_key_config.conditional);
		var insert_image = ((typeof meta_key_config.insert_image !== 'undefined') && meta_key_config.insert_image) && !read_only;

		// Read row data
		if(
			(row === null) ||
			(typeof row !== 'object') ||
			(typeof row.data !== 'object')
		) {
			return '';
		}
		var data = row.data;

		// Get column count
		if(typeof data.length === 'undefined') { return ''; }
		var column_count = data.length;

		// Build data grid row HTML
		var return_html = '<tr data-index="' + this.esc_attr(row_index) + '">';

		if(!read_only) {

			var row_id = 'wsf-data-grid-bulk-' + meta_key + '-' + group_index + '-' + row_index;

			// Sort
			return_html += '<td data-fixed-sort><div data-action="wsf-data-grid-row-sort"' + this.esc_attr_tooltip(this.language('data_grid_row_sort'), 'top-left') + '>' + this.svg('sort') + '</div></td>'

			// Selector
			var bulk_action_row_checked = ((typeof bulk_action_row_ids === 'object') && (bulk_action_row_ids.indexOf(row_index) !== -1));
			return_html += '<td data-fixed-select' + this.esc_attr_tooltip(this.language('data_grid_row_bulk_select'), 'right') + '><input data-action="wsf-data-grid-row-select" id="' + this.esc_attr(row_id) + '" class="wsf-field" type="checkbox" tabindex="-1"' + (bulk_action_row_checked ? ' checked' : '') + ' /><label for="' + this.esc_attr(row_id) + '" class="wsf-label"></label></td>'
		}

		// Build each column
		for(var column_index = 0; column_index < column_count; column_index++) {

			var column_value = data[column_index];
			return_html += '<td' + (insert_image ? ' data-insert-image' : '') + '><input class="wsf-field wsf-field-small" type="text" data-column="' + this.esc_attr(column_index) + '" value="' + this.esc_attr(column_value) + '"' + (read_only ? ' readonly' : '') + ' />';

			if(insert_image) {

				return_html += '<div data-action="wsf-insert-image"' + this.esc_attr_tooltip(this.language('data_grid_insert_image'), 'left') + '>' + this.svg('file-picture') + '</div>';
			}

			return_html += '</td>';

			// Max columns
			if((max_columns > 0) && (column_index == (max_columns - 1))) { break; }
		}

		// Sub type edit
		if(type_sub !== false) {

			return_html += '<td data-fixed-icon><div data-action="wsf-data-grid-' + this.esc_attr(type_sub) + '-edit"' + this.esc_attr_tooltip(this.language('data_grid_' + type_sub + '_edit'), 'top-center') + '>' + this.svg('settings') + '</div></td>';
			return_html += '<td data-fixed-icon><div data-action="wsf-data-grid-' + this.esc_attr(type_sub) + '-clone"' + this.esc_attr_tooltip(this.language('data_grid_' + type_sub + '_clone'), 'top-center') + '>' + this.svg('clone') + '</div></td>';
		}

		// Supported attributes
		if(row_default) { return_html += '<td data-fixed-icon><div data-attribute="default" data-status="' + (row.default ? 'on': '') + '"' + (read_only ? ' data-read-only' : '') + this.esc_attr_tooltip(this.language('data_grid_row_default'), 'top-center') + '>' + this.svg('check') + '</div></td>'; }
		if(row_required) { return_html += '<td data-fixed-icon><div data-attribute="required" data-status="' + (row.required ? 'on': '') + '"' + (read_only ? ' data-read-only' : '') + this.esc_attr_tooltip(this.language('data_grid_row_required'), 'top-center') + '>' + this.svg('asterisk') + '</div></td>'; }
		if(row_disabled) { return_html += '<td data-fixed-icon><div data-attribute="disabled" data-status="' + (row.disabled ? 'on': '') + '"' + (read_only ? ' data-read-only' : '') + this.esc_attr_tooltip(this.language('data_grid_row_disabled'), 'top-center') + '>' + this.svg('disabled') + '</div></td>'; }
		if(row_hidden) { return_html += '<td data-fixed-icon><div data-attribute="hidden" data-status="' + (row.hidden ? 'on': '') + '"' + (read_only ? ' data-read-only' : '') + this.esc_attr_tooltip(this.language('data_grid_row_hidden'), 'top-center') + '>' + this.svg('visible') + this.svg('hidden') + '</div></td>'; }

		// Delete
		if(!read_only) {

			return_html += '<td data-fixed-icon><div data-action="wsf-data-grid-row-delete"' + this.esc_attr_tooltip(this.language('data_grid_row_delete'), 'top-right') + '>' + this.svg('delete-circle') + '</div></td>';
		}

		return_html += "</tr>\n";

		return return_html;
	}

	// Data grids - Init
	$.WS_Form.prototype.sidebar_data_grids_init = function(obj) {

		// Init data grids
		$('.wsf-data-grid:not(.wsf-data-grid-initialized)', obj).each(function(i, e) {

			$.WS_Form.this.data_grid_init($(this), e);
		});
	}

	// Data grid - Settings - Children
	$.WS_Form.prototype.data_grid_settings_children = function(data_grid_obj, obj) {

		// Meta value
		var this_meta_value = obj.is(':checked');

		// Children
		var children = obj.attr('data-children');
		if(children) {

			var children_array = children.split(',');

			for(var child_index in children_array) {

				if(!children_array.hasOwnProperty(child_index)) { continue; }

				var child = children_array[child_index];

				if(this_meta_value) {

					$('#' + child, data_grid_obj).show();

				} else {

					$('#' + child, data_grid_obj).hide();
				}
			}
		}
	}

	// Data grid - Init
	$.WS_Form.prototype.data_grid_init = function(obj, element) {

		element.render = function(read_only, row_index_focus, bulk_action_row_ids) {

			// Read only?
			if(typeof read_only === 'undefined') { read_only = false; }

			// Focus row?
			if(typeof row_index_focus === 'undefined') { row_index_focus = false; }

			// Bulk action row ids?
			if(typeof bulk_action_row_ids === 'undefined') { bulk_action_row_ids = false; }

			// Get data grid attributes
			var object = obj.attr('data-object');
			var object_id = obj.attr('data-id');
			var meta_key = obj.attr('data-meta-key');
			var meta_key_config = $.WS_Form.meta_keys[meta_key];
			var meta_key_type_sub = (typeof meta_key_config.type_sub !== 'undefined') ? meta_key_config.type_sub : false;
			var data_source = (typeof meta_key_config.data_source !== 'undefined') ? meta_key_config.data_source : false;

			// Get object data
			var object_data = $.WS_Form.this.get_object_data(object, object_id, true);
			if(object_data === false) { $.WS_Form.this.error('error_object_data'); }

			// Get current data grid data
			var meta_value = $.WS_Form.this.get_object_meta_value(object_data, meta_key, '', true);

			// If data is empty, we'll create empty data
			if(meta_value === '') {

				var meta_value = $.extend(true, {}, meta_key_config.default);
				$.WS_Form.this.set_object_meta_value(object_data, meta_key, meta_value);
			}

			// Optimize data
			meta_value = $.WS_Form.this.data_grid_optimize(meta_value);

			// Render HTML
			var data_source_id = $.WS_Form.this.get_data_source_id(object_data);

			obj.html($.WS_Form.this.data_grid_html(meta_key, meta_value, data_source_id, read_only, bulk_action_row_ids, object, object_id));

			var render_redo = false;

			// Data source
			if(data_source) {

				// Initial render
				$.WS_Form.this.data_source_render(obj, element);
			}

			if(!read_only) {

				// Focus
				if(row_index_focus !== false) {

					var input_first = $('tr[data-index="' + $.WS_Form.this.esc_selector(row_index_focus) + '"] td input[type="text"]').first();
					if(input_first.val()) { input_first.trigger('select'); } else { input_first.trigger('focus'); }
				}

				// Auto group
				$('[data-action="wsf-data-grid-auto-group"]', obj).on('change', function() {

					var auto_group_index = $(this).val();

					// Get group_index
					var group_index = $(this).closest('.wsf-data-grid-group').attr('data-group-index');

					// Get meta data (Deep clone)
					var group = $.extend(true, {}, meta_value.groups[group_index]);

					// Get rows
					var rows = group.rows;

					// Ids for split groups: keep source group's id on first bucket, then monotonic new ids (sort must not change ids)
					var id_next = $.WS_Form.this.data_grid_group_id_next(meta_value);
					var first_split_group = true;

					// Create new groups data
					var groups_new = [];
					for(var row_index in rows) {

						if(!rows.hasOwnProperty(row_index)) { continue; }

						// Get label
						var group_label = rows[row_index].data[auto_group_index];
						if(typeof group_label === 'undefined') { group_label = ''; }

						// See if this exists, if not create key
						if(typeof groups_new[group_label] === 'undefined') {

							groups_new[group_label] = $.extend(true, {}, group);
							groups_new[group_label].label = (group_label == '') ? $.WS_Form.this.language('data_grid_group_label_default') : group_label;
							groups_new[group_label].rows = [];
							groups_new[group_label].mask_group = 'on';
							groups_new[group_label].page = '0';
							groups_new[group_label].disabled = '';

							if(first_split_group) {

								first_split_group = false;
								var id_src = parseInt(group.id, 10);
								groups_new[group_label].id = (!isNaN(id_src)) ? id_src : 0;
							} else {

								groups_new[group_label].id = id_next;
								id_next++;
							}
						}

						// Add row to group
						groups_new[group_label].rows.push(rows[row_index]);
					}

					// Move to meta_value
					meta_value.groups = [];
					for(var group_key in groups_new) {

						if(!groups_new.hasOwnProperty(group_key)) { continue; }

						meta_value.groups.push(groups_new[group_key]);
					}

					// Sort each group by label
					meta_value.groups.sort(function(a, b) {

						return (a.label === b.label) ? true : ((a.label < b.label) ? -1 : 1);
					});

					// Reset group index
					meta_value.group_index = 0;

					// Render
					element.render();
				});

				// Calculate width of icon and delete columns combined and set that as padding right on table
				$('.wsf-data-grid-groups table', obj).each(function() {

					var th_icon_icons_width = 0;
					var th_icons = $('th[data-fixed-icon]', $(this));
					for(var th_icon_index = 0; th_icon_index < th_icons.length; th_icon_index++) {

						th_icon_icons_width += $(th_icons[th_icon_index]).outerWidth();
					}

					var table_padding_right = th_icon_icons_width;

					if(ws_form_settings.rtl) {

						$(this).css({'padding-right': '47px', 'padding-left': table_padding_right + 'px'});

					} else {

						$(this).css({'padding-left': '47px', 'padding-right': table_padding_right + 'px'});
					}
				});

				var data_grid_upload_window = $('.wsf-data-grid-upload-csv-window', obj);
				var data_grid_sidebar_obj = obj.closest('.wsf-sidebar');
				data_grid_upload_window.data('wsf-sidebar', data_grid_sidebar_obj);

				var data_grid_upload_reset = function() {

					$('.wsf-object-upload-intro', data_grid_upload_window).show();
					$('.wsf-uploads', data_grid_upload_window).empty();
					data_grid_upload_window.hide();
				};

				var data_grid_upload_show = function() {

					$('.wsf-object-upload-intro', data_grid_upload_window).show();
					$.WS_Form.this.sidebar_upload_dropzone_show(data_grid_upload_window);
				};

				// Drag enter — whole sidebar content (under sub-nav) when Choices panel is visible
				data_grid_sidebar_obj.off('dragenter.wsf_data_grid_upload').on('dragenter.wsf_data_grid_upload', function (e) {

					e.stopPropagation();
					e.preventDefault();

					if(!$.WS_Form.this.drag_is_file(e)) { return; }

					// Only when this data grid's tab panel is visible
					var panel_obj = obj.closest('.wsf-sidebar-tabs-panel');
					if(panel_obj.length && !panel_obj.is(':visible')) { return; }

					// Do not interrupt an in-progress upload
					if($('.wsf-uploads', data_grid_upload_window).children().length) { return; }

					data_grid_upload_show();
				});

				// Drag over
				data_grid_upload_window.on('dragover', function (e) {

					e.stopPropagation();
					e.preventDefault();
				});

				// Drop
				data_grid_upload_window.on('drop', function (e) {

					e.preventDefault();

					var files = e.originalEvent.dataTransfer.files;
					$.WS_Form.this.data_grid_upload_csv(object, object_id, meta_key, files, $(this), data_grid_upload_reset);
				});

				// Drag leave
				data_grid_upload_window.on('dragleave', function (e) {

					// Keep overlay visible while uploading
					if($('.wsf-uploads', data_grid_upload_window).children().length) { return; }

					data_grid_upload_window.hide();
				});

				// Upload
				$('[data-action="wsf-data-grid-upload"]', obj).on('click', function() {

					// Click file input
					$('input[id="wsf-data-grid-upload-file"]', obj).trigger('click');
				});
				$('input[id="wsf-data-grid-upload-file"]', obj).on('change', function() {

					var files = $('input[id="wsf-data-grid-upload-file"]', obj).prop("files");

					if(files.length > 0) {

						$('.wsf-uploads', data_grid_upload_window).empty();
						data_grid_upload_show();
						$.WS_Form.this.data_grid_upload_csv(object, object_id, meta_key, files, data_grid_upload_window, data_grid_upload_reset);
					}
				});

				// Media picker
				var insert_image = ((typeof meta_key_config.insert_image !== 'undefined') && meta_key_config.insert_image);
				if(insert_image) {

					$('[data-action="wsf-insert-image"]', obj).on('click', function() {

						// Get associated input
						$.WS_Form.this.file_frame_input_obj = $('input', $(this).closest('td'));

						// If the media frame already exists, reopen it.
						if($.WS_Form.this.file_frame) {

							// Open frame
							$.WS_Form.this.file_frame.open();
							return;
						}

						// Create the media frame.
						$.WS_Form.this.file_frame = wp.media.frames.file_frame = wp.media({

							title: 'Select image',
							library: {
								type: 'image'
							},
							button: {
								text: 'Use this image'
							},
							multiple: false
						});

						// When an image is selected, run a callback.
						$.WS_Form.this.file_frame.on('select', function() {

							// We set multiple to false so only get one image from the uploader
							var attachment = $.WS_Form.this.file_frame.state().get('selection').first().toJSON();

							// Get img tag attributes
							var img_src = attachment.url;
							var img_alt = attachment.alt;
							var img_width = attachment.width;
							var img_height = attachment.height;

							// Build HTML
							var img_html = '<img' + (img_width ? (' width="' + $.WS_Form.this.esc_attr(img_width) + '"') : '') + (img_height ? (' height="' + $.WS_Form.this.esc_attr(img_height) + '"') : '') + (img_alt ? (' alt="' + $.WS_Form.this.esc_attr(img_alt) + '"') : '') + ' src="' + $.WS_Form.this.esc_attr(img_src)+ '" />';

							// Set input value
							$.WS_Form.this.file_frame_input_obj.val(img_html).trigger('input');
						});

						// Finally, open the modal
						$.WS_Form.this.file_frame.open();
					});
				}
			}

			// Download
			$('[data-action="wsf-data-grid-download"]', obj).on('click', function() {

				// Get current group object
				var group_obj = $($('.wsf-data-grid-group-tabs .ui-tabs-active').find('a').attr('href'), obj);

				// Get group index
				var group_index = group_obj.attr('data-group-index');

				// Initiate file download
				$.WS_Form.this.data_grid_download_csv(object, object_id, meta_key, group_index);
			});

			if(!read_only) {
				// Action - Edit
				$('[data-action="wsf-data-grid-action-edit"]', obj).on('click', function() {

					$.WS_Form.this.data_grid_row_open($(this), 'action', meta_value);
				});

				// Action - Clone
				$('[data-action="wsf-data-grid-action-clone"]', obj).on('click', function(e) {

					// Save
					$.WS_Form.this.action_save();

					// Clone
					$.WS_Form.this.data_grid_row_clone($(this), obj, object, object_id, element, meta_value, meta_key_type_sub);
				});

				// Attributes
				$('[data-attribute]', obj).on('click', function() {

					// Read attribute data
					var attribute = $(this).attr('data-attribute');

					// Get group
					var group_index = $(this).closest('.wsf-data-grid-group').attr('data-group-index');
					var group = meta_value.groups[group_index];

					var rows = group.rows;

					var attribute_on = ($(this).attr('data-status') == 'on');

					// Determine whether you can multi-select default values
					var multiple = (obj.closest('.wsf-sidebar').find('[data-meta-key="multiple"]:checked').length == 1);
					switch(attribute) {

						case 'default' :

							var row_default_multiple = (typeof meta_key_config.row_default_multiple !== 'undefined') ? meta_key_config.row_default_multiple : false;
							multiple = (multiple || row_default_multiple);
							break;

						case 'required' :

							var row_required_multiple = (typeof meta_key_config.row_required_multiple !== 'undefined') ? meta_key_config.row_required_multiple : false;
							multiple = (multiple || row_required_multiple);
							break;

						case 'disabled' :

							multiple = true;
							break;

						case 'hidden' :

							multiple = true;
							break;
					}

					// If this is a default or required attribute and you cannot select multiple, then clear current
					if(!multiple) {

						// CSS change
						$('.wsf-data-grid-group [data-attribute="' + $.WS_Form.this.esc_selector(attribute) + '"]', $(this).closest('.wsf-data-grid-groups')).attr('data-status', '');

						// Data change
						for(var group_all_index in meta_value.groups) {

							if(!meta_value.groups.hasOwnProperty(group_all_index)) { continue; }

							var group_all = meta_value.groups[group_all_index];
							var rows_all = group_all.rows;

							// Data change
							for(var row_all_index in rows_all) {

								if(!rows_all.hasOwnProperty(row_all_index)) { continue; }

								delete rows_all[row_all_index][attribute];
							}
						}
					}

					// CSS change
					if(attribute_on) {

						$(this).attr('data-status', '');
						var attribute_value = '';

					} else {

						$(this).attr('data-status', 'on');
						var attribute_value = 'on';
					}

					// Get row offset
					var page = group.page;
					var rows_per_page = meta_value.rows_per_page;
					var row_offset = (page * rows_per_page);

					// Get data position
					var row_index = row_offset + ($(this).closest('tr').index());

					// Data change
					if(attribute_value == '') {

						delete rows[row_index][attribute];

					} else {

						rows[row_index][attribute] = attribute_value;
					}

				});

				// Options
				$('[data-action="wsf-data-grid-settings"]', obj).on('click', function() {

					// Get options div
					var options_wrapper = $('.wsf-data-grid-settings-wrapper', obj);
					var options = $('.wsf-data-grid-settings', obj);

					// Determine if options is visible or not
					var visible = options.is(':visible');

					// Animate
					if(visible) {

						// Hide
						$(this).removeClass('wsf-editing');
						options_wrapper.removeClass('wsf-data-grid-settings-open');
						options.slideUp();

					} else {

						// Show
						$(this).addClass('wsf-editing');
						options_wrapper.addClass('wsf-data-grid-settings-open');
						options.slideDown();
					}
				});

				// Options - Checkboxes - Init
				$('input[data-checkbox][data-children]', obj).each(function() {

					$.WS_Form.this.data_grid_settings_children(obj, $(this));
				});

				// Options - Checkboxes
				$('input[data-checkbox]', obj).on('change', function() {

					// Get group_index
					var group_index = $(this).closest('.wsf-data-grid-group').attr('data-group-index');

					// Get meta data
					var group = meta_value.groups[group_index];

					// Meta key
					var this_meta_key = $(this).attr('data-checkbox');

					// Meta value
					var this_meta_value = $(this).is(':checked');

					// Set value
					group[this_meta_key] = this_meta_value ? 'on' : '';

					// Children
					$.WS_Form.this.data_grid_settings_children(obj, $(this));
				});

				// Options - Text
				$('input[data-text]', obj).on('input', function() {

					// Get group_index
					var group_index = $(this).closest('.wsf-data-grid-group').attr('data-group-index');

					// Get meta data
					var group = meta_value.groups[group_index];

					// Meta key
					var this_meta_key = $(this).attr('data-text');

					// Meta value
					var this_meta_value = ($(this).val() != '') ? $(this).val() : $.WS_Form.this.language('data_grid_group_label_default');

					// Set value
					group[this_meta_key] = this_meta_value;

					// Update tab copy
					$('.wsf-data-grid-group-tab a[href="#wsf-data-grid-group-' + $.WS_Form.this.esc_selector(group_index) + '"], .wsf-data-grid-group-tab span', obj).html($.WS_Form.this.esc_html(this_meta_value));
				});
			}

			// Options - Rows per page
			$('[data-action="wsf-data-grid-rows-per-page"]', obj).on('click', function() {

				// Get rows per page
				var rows_per_page = parseInt($(this).siblings('select').first().val(), 10);

				// Save rows per page
				$.WS_Form.this.data_grid_group_rows_per_page_set(meta_value, rows_per_page, object, object_id, meta_key, function() {

					// Refresh data grid
					element.render(read_only);
				});
			});
			$('[data-action="wsf-data-grid-rows-per-page"]', obj).each(function() {

				$(this).siblings('select').first().on('change', function() {

					$('[data-action="wsf-data-grid-rows-per-page"]', obj).prop('disabled', false);
				});
			});

			// Pagination
			$('.wsf-data-grid-pagination', obj).each(function() {

				// Get group_index
				var group_index = $(this).closest('.wsf-data-grid-group').attr('data-group-index');

				// Get meta data
				var group = meta_value.groups[group_index];
				var rows_per_page = meta_value.rows_per_page;
				var page = (rows_per_page == 0) ? 0 : parseInt(group.page, 10);
				var rows = group.rows;
				var row_offset = (page * rows_per_page);
				var row_count = rows.length;
				var pagination_reach = 4;

				// Total pages
				var pages = (rows_per_page == 0) ? 1 : Math.ceil(row_count / rows_per_page);

				// If current page is beyond last page, set page to last page
				if(((page * rows_per_page) >= row_count) && (row_count > 0)) {

					// Go to the last page
					page = (pages - 1);

					// Save new page
					$.WS_Form.this.data_grid_group_page_set(group, group_index, page, object, object_id, meta_key, function() {

						// Refresh data grid
						render_redo = true;
					});
				}

				if(pages > 1) {

					// Calculate page positions for navigation elements
					var page_first = 0;
					var page_last = (pages - 1);
					var page_previous = (page > 0) ? (page - 1) : page;
					var page_next = (page < page_last) ? (page + 1) : page;
					var page_previous_disabled = ((page == 0) ? ' class="disabled"' : '');
					var page_next_disabled = ((page == page_last) ? ' class="disabled"' : '');

					// Previous
					var pagination_html = '<li data-page="' + $.WS_Form.this.esc_attr(page_first) + '"' + page_previous_disabled + '><div>' + $.WS_Form.this.svg('first') + '</div></li>';
					pagination_html += '<li data-page="' + $.WS_Form.this.esc_attr(page_previous) + '"' + page_previous_disabled + '><div>' + $.WS_Form.this.svg('previous') + '</div></li>';

					// Pagination start and end (Goes as far as pagination reach)
					var page_index_start = page - pagination_reach;
					if(page_index_start < 0) { page_index_start = 0; }
					var page_index_end = page + pagination_reach;
					if(page_index_end > page_last) { page_index_end = page_last; }

					// Pagination
					for(var page_index = page_index_start; page_index < (page_index_end + 1); page_index++) {

						pagination_html += '<li' + ((page_index == page) ? ' class="active"' : '') + ' data-page="' + $.WS_Form.this.esc_attr(page_index) + '"><div>' + (page_index + 1) + '</div></li>';
					}

					// Next
					pagination_html += '<li data-page="' + $.WS_Form.this.esc_attr(page_next) + '"' + page_next_disabled + '><div>' + $.WS_Form.this.svg('next') + '</div></li>';
					pagination_html += '<li data-page="' + $.WS_Form.this.esc_attr(page_last) + '"' + page_next_disabled + '><div>' + $.WS_Form.this.svg('last') + '</div></li>';

					// Inject pagination
					$(this).prepend(pagination_html);

					// Pagination events
					$('li[data-page]', $(this)).on('click', function() {

						// Get page
						var page_new = $(this).attr('data-page');
						if(page != page_new) {

							// Save new page
							$.WS_Form.this.data_grid_group_page_set(group, group_index, page_new, object, object_id, meta_key, function() {

								// Refresh data grid
								element.render(read_only);
							});
						}
					});

				} else {

					// Remove page selector, only 1 page
					$(this).remove();
				}
			});

			// Redo render because pages changed
			if(render_redo) { element.render(read_only); return false; }

			// Group tabs
			var meta_key_config = $.WS_Form.meta_keys[meta_key];
			var groups_group = meta_key_config.groups_group;

			if(groups_group) {

				var group_index = meta_value.group_index;
				$('.wsf-data-grid-groups', obj).tabs({

					active: group_index,

					activate: function(e, ui) {

						if(!read_only) {

							// Refresh sortable positions (to ensure li helpers vertical positioning is correct)
							$('table.wsf-data-grid-table', obj).sortable('refreshPositions');
						}

						// Get new group index
						var group_index_new = ui.newTab.index();

						// Save new group index to scratch
						meta_value.group_index = group_index_new;

						// Get object data of original field
						var object_data_old = $.WS_Form.this.get_object_data(object, object_id);
						if(object_data_old === false) { $.WS_Form.this.error('error_object_data'); }

						// Get data grid data of original field
						var meta_value_old = $.WS_Form.this.get_object_meta_value(object_data_old, meta_key, false);
						if(meta_value_old === false) { $.WS_Form.this.error('error_object_meta_value'); }

						if(typeof meta_value_old.groups[group_index_new] !== 'undefined') {

							// Loader on
							$.WS_Form.this.loader_on();

							// Save new group index to original field
							meta_value_old.group_index = group_index_new;

							// Build parameters
							var params = {

								form_id: $.WS_Form.this.form_id
							};

							// Object data
							params[object] = object_data_old;
							params[object].history_suppress = 'on';

							// Call AJAX request
							$.WS_Form.this.api_call(object + '/' + object_id + '/put/', 'POST', params, function(response) {

								// Loader off
								$.WS_Form.this.loader_off();
							});
						}
					}
				});

				if(!read_only) {

					// Group tabs - Sortable
					$('.wsf-data-grid-group-tabs', obj).sortable({

						cursor:				'move',
						containment: 		'parent',
						scroll: 			false,
						forceHelperSize:	true,
						placeholder:		'wsf-data-grid-group-tab-placeholder',
						cancel:				'.wsf-ui-cancel',
						items:				'li:not(.wsf-ui-cancel)',

						start: function(e, ui) {

							// Get index being dragged
							$.WS_Form.data_grid_group_tab_index_dragged_from = ui.helper.index();

							var height = ui.helper.height();
							var width = ui.helper.outerWidth();
							var styles = [
								'height: ' + height + 'px',
								'width: ' + width + 'px'
							].join(';');

							ui.placeholder.attr('style', styles);
						},

						stop: function(e, ui) {

							// Get meta value
							var meta_value = $.WS_Form.this.get_object_meta_value(object_data, meta_key);
							if(meta_value === false) { $.WS_Form.this.error('error_object_meta_value'); }

							// Get groups
							var groups = meta_value.groups;

							// Get index dragged to
							var group_index_old = $.WS_Form.data_grid_group_tab_index_dragged_from;
							var group_index_new = ui.item.index();

							// Move meta data index
							if (group_index_new >= groups.length) {

								var k = group_index_new - groups.length;
								while ((k--) + 1) {
									groups.push(undefined);
								}
							}
							groups.splice(group_index_new, 0, groups.splice(group_index_old, 1)[0]);
						}
					});

					// Group tabs - Add
					$('[data-action="wsf-data-grid-group-add"]', obj).on('click', function() {

						if(typeof meta_value.groups[0] !== 'undefined') {

							// Build new group (Deep clone)
							var group_new = $.extend(true, {}, meta_value.groups[0]);

							// No rows for a new group
							group_new.rows = [];

							// Defaults
							group_new.label = $.WS_Form.this.language('data_grid_group_label_default');
							group_new.disabled = '';
							group_new.mask_group = '';
							group_new.label_render = '';

							group_new.id = $.WS_Form.this.data_grid_group_id_next(meta_value);

							// Add group
							meta_value.groups.push(group_new);

							// Get group count and set group_index to last
							meta_value.group_index = meta_value.groups.length - 1;

							// Refresh data grid
							element.render();

						} else {

							$.WS_Form.this.error('error_data_grid_default_group');
						}
					});

					// Group tabs - Delete
					$('[data-action="wsf-data-grid-group-delete"]', obj).on('click', function() {

						var group_obj = $(this).closest('li');
						var group_index = group_obj.index();

						// Get groups
						var groups = meta_value.groups;

						// Buttons
						var buttons = [

							{label:$.WS_Form.this.language('cancel'), action:'wsf-cancel'},
							{label:$.WS_Form.this.language('delete'), action:'wsf-confirm', class:'wsf-button-danger'}
						];

						// Call popover
						$.WS_Form.this.popover($.WS_Form.this.language('confirm_data_grid_group_delete'), buttons, group_obj, function() {

							// Delete row
							delete groups[group_index];

							// Remove empty values and write back to meta_value
							meta_value.groups = $.WS_Form.this.array_remove_empty(groups);

							// Select next closest tab
							group_index--;
							if(group_index < 0) { group_index = 0; }
							meta_value.group_index = group_index;

							// Refresh data grid
							element.render();
						});
					});
				}
			}

			if(!read_only) {

				// Columns - Add
				$('[data-action="wsf-data-grid-column-add"]', obj).on('click', function() {

					// Get columns
					var columns = meta_value.columns;

					// Get highest column id
					var id_new = 0;
					for(var key in columns) {

						if(!columns.hasOwnProperty(key)) { continue; }

						if(columns[key].id > id_new) { id_new = columns[key].id; }
					}
					id_new++;

					// Build new column
					var column_new = {

						'id':		id_new,
						'label':	$.WS_Form.this.language('data_grid_column_label_default')
					}

					// Add column
					meta_value.columns.push(column_new);

					// Add column to rows
					var groups = meta_value.groups;

					for(var group_key in groups) {

						if(!groups.hasOwnProperty(group_key)) { continue; }

						var group = groups[group_key];

						var rows = group.rows;

						for(var row_key in rows) {

							if(!rows.hasOwnProperty(row_key)) { continue; }

							var row = rows[row_key];

							if(row === null) { continue; }

							row.data.push('');
						}
					}

					// Update data mask fields
					$.WS_Form.this.data_grid_update_mask_row_lookups(object, object_id, meta_key);

					// Get current scroll position
					var scroll_left = $('.wsf-data-grid-table-inner', obj).scrollLeft();

					// Render
					element.render();

					var last_th_obj = $(".wsf-data-grid-table-inner thead th:not('[data-fixed-icon]')", obj).last();

					// Get width of newly added column
					var column_width = last_th_obj.outerWidth();

					// Scroll left
					$('.wsf-data-grid-table-inner', obj).scrollLeft(scroll_left).animate({scrollLeft: scroll_left + column_width}, 200);

					// Select input
					$('input', last_th_obj).trigger('select');
				});

				// Columns - Delete
				$('[data-action="wsf-data-grid-column-delete"]', obj).on('click', function() {

					// Get column ID to delete
					var column_obj = $(this).closest('th');
					var column_id = $(this).attr('data-id');

					// Buttons
					var buttons = [

						{label:$.WS_Form.this.language('cancel'), action:'wsf-cancel'},
						{label:$.WS_Form.this.language('delete'), action:'wsf-confirm', class:'wsf-button-danger'}
					];

					// Call popover
					$.WS_Form.this.popover($.WS_Form.this.language('confirm_data_grid_column_delete'), buttons, column_obj, function() {

						// Get columns
						var columns = meta_value.columns;

						// Find key to delete
						for(var column_key in columns) {

							if(!columns.hasOwnProperty(column_key)) { continue; }

							if(parseInt(columns[column_key].id) == parseInt(column_id, 10)) {

								delete columns[column_key];

								// Remove empty elements after delete
								meta_value.columns = $.WS_Form.this.array_remove_empty(meta_value.columns);

								break;
							}
						}

						// Delete column from groups and rows
						if(column_key !== false) {

							var groups = meta_value.groups;

							for(var group_key in groups) {

								if(!groups.hasOwnProperty(group_key)) { continue; }

								var group = groups[group_key];

								var rows = group.rows;

								for(var row_key in rows) {

									if(!rows.hasOwnProperty(row_key)) { continue; }

									var row = rows[row_key];

									if(row === null) { continue; }

									delete row.data[column_key];

									// Remove empty elements after delete
									row.data = $.WS_Form.this.array_remove_empty(row.data);
								}
							}
						}

						// Update data mask fields
						$.WS_Form.this.data_grid_update_mask_row_lookups(object, object_id, meta_key);

						// Get current scroll position
						var scroll_left = $('.wsf-data-grid-table-inner', obj).scrollLeft();

						// Get width of newly added column
						var column_width = column_obj.outerWidth();

						// Render
						element.render();

						// Scroll left
						$('.wsf-data-grid-table-inner', obj).scrollLeft(scroll_left).animate({scrollLeft: scroll_left - column_width}, 200);
					});
				});

				// Column - Name
				$('[data-action="wsf-data-grid-column-label"]', obj).on('keydown input', function(e) {

					var keyCode = e.keyCode || e.which;

					// Enter key
					if (keyCode === 13) {

						$(this).trigger('blur');
						return false;
					}

					// Get column index
					var column_index = $(this).attr('data-column');
					var column = meta_value.columns[column_index];

					// Meta value
					var label = ($(this).val() != '') ? $(this).val() : $.WS_Form.this.language('data_grid_column_label_default');

					// Update column label
					meta_value.columns[column_index].label = label;

					// Update data mask fields
					$.WS_Form.this.data_grid_update_mask_row_lookups(object, object_id, meta_key);
				});

				// Rows - Input changes
				$('td input[type="text"]', obj).on('keydown input', function(e) {

					var keyCode = e.keyCode || e.which;

					// Enter key
					if (keyCode === 13) {

						var inputs = $('input[type="text"]', obj);
						var idx = inputs.index(this);
						if(typeof inputs[idx + 1] !== 'undefined') { $(inputs[idx + 1]).trigger('focus'); }
						return false;
					}

					// Get group
					var group_index = $(this).closest('.wsf-data-grid-group').attr('data-group-index');
					var group = meta_value.groups[group_index];

					// Get row offset
					var page = group.page;
					var rows_per_page = meta_value.rows_per_page;
					var row_offset = (page * rows_per_page);

					// Get data position
					var row_index = row_offset + ($(this).closest('tr').index());
					var column_index = $(this).attr('data-column');

					// Update row data
					var rows = group.rows;
					rows[row_index].data[column_index] = $(this).val();
				});

				// Rows - Paste (multi-row / multi-column expansion)
				$('td input[type="text"]', obj).on('paste', function(e) {

					// Skip for grids that store JSON in cells
					if((meta_key_type_sub === 'conditional') || (meta_key_type_sub === 'action')) { return; }

					// Get clipboard text
					var clipboard_data = (e.originalEvent && e.originalEvent.clipboardData) ? e.originalEvent.clipboardData : window.clipboardData;
					if(!clipboard_data) { return; }
					var paste_text = clipboard_data.getData('text');
					if((typeof paste_text !== 'string') || (paste_text === '')) { return; }

					// Parse clipboard data into a 2D array (delimiter auto-detected)
					var paste_data = $.WS_Form.this.data_grid_parse_clipboard(paste_text);
					if(paste_data.length === 0) { return; }

					// If a single cell, let the browser handle the paste natively
					if((paste_data.length === 1) && (paste_data[0].length <= 1)) { return; }

					// We are taking over the paste
					e.preventDefault();

					// Resolve target group and start cell
					var $input = $(this);
					var group_index_paste = $input.closest('.wsf-data-grid-group').attr('data-group-index');
					var group_paste = meta_value.groups[group_index_paste];
					if(!group_paste) { return; }

					var rows_per_page_paste = meta_value.rows_per_page;
					var page_paste = (rows_per_page_paste == 0) ? 0 : group_paste.page;
					var row_offset_paste = (page_paste * rows_per_page_paste);

					var start_row_index = row_offset_paste + ($input.closest('tr').index());
					var start_column_index = parseInt($input.attr('data-column'), 10);
					if(isNaN(start_column_index)) { start_column_index = 0; }

					// Ensure rows array exists
					if((group_paste.rows === null) || (typeof group_paste.rows !== 'object')) {

						group_paste.rows = [];
					}

					// Determine column capacity
					var max_columns_paste = ((typeof meta_key_config.max_columns !== 'undefined') ? meta_key_config.max_columns : 0);
					var columns_added = 0;

					// Calculate maximum required column index from paste data
					var paste_max_columns = 0;
					for(var pr_index = 0; pr_index < paste_data.length; pr_index++) {

						if(paste_data[pr_index].length > paste_max_columns) { paste_max_columns = paste_data[pr_index].length; }
					}
					var required_column_count = start_column_index + paste_max_columns;

					// Cap to max_columns if set
					if((max_columns_paste > 0) && (required_column_count > max_columns_paste)) { required_column_count = max_columns_paste; }

					// Add columns if needed
					while(meta_value.columns.length < required_column_count) {

						// Get highest column id
						var col_id_new = 0;
						for(var col_id_key in meta_value.columns) {

							if(!meta_value.columns.hasOwnProperty(col_id_key)) { continue; }

							if(meta_value.columns[col_id_key].id > col_id_new) { col_id_new = meta_value.columns[col_id_key].id; }
						}
						col_id_new++;

						meta_value.columns.push({

							'id':		col_id_new,
							'label':	$.WS_Form.this.language('data_grid_column_label_default')
						});

						// Sync existing rows in all groups
						var sync_groups = meta_value.groups;
						for(var sync_group_key in sync_groups) {

							if(!sync_groups.hasOwnProperty(sync_group_key)) { continue; }

							var sync_group = sync_groups[sync_group_key];
							if(!sync_group || (sync_group.rows === null) || (typeof sync_group.rows !== 'object')) { continue; }

							for(var sync_row_key in sync_group.rows) {

								if(!sync_group.rows.hasOwnProperty(sync_row_key)) { continue; }
								if(sync_group.rows[sync_row_key] === null) { continue; }

								sync_group.rows[sync_row_key].data.push('');
							}
						}

						columns_added++;
					}

					var column_count_paste = meta_value.columns.length;

					// Apply paste
					var rows_paste = group_paste.rows;
					var last_row_index_written = start_row_index;

					for(var paste_row_index = 0; paste_row_index < paste_data.length; paste_row_index++) {

						var paste_row = paste_data[paste_row_index];
						var target_row_index = start_row_index + paste_row_index;

						// Create row if it doesn't exist
						while(rows_paste.length <= target_row_index) {

							var blank_data = new Array(column_count_paste).join('.').split('.');

							rows_paste.push({

								'id':	$.WS_Form.this.data_grid_row_next_id(meta_value),
								'data':	blank_data
							});
						}

						// Ensure row data array is long enough
						var target_row = rows_paste[target_row_index];
						if(target_row === null) {

							// Replace null entries with a fresh row
							target_row = {

								'id':	$.WS_Form.this.data_grid_row_next_id(meta_value),
								'data':	new Array(column_count_paste).join('.').split('.')
							};
							rows_paste[target_row_index] = target_row;
						}
						while(target_row.data.length < column_count_paste) { target_row.data.push(''); }

						// Write cells
						for(var paste_column_index = 0; paste_column_index < paste_row.length; paste_column_index++) {

							var target_column_index = start_column_index + paste_column_index;
							if(target_column_index >= column_count_paste) { break; }

							target_row.data[target_column_index] = paste_row[paste_column_index];
						}

						last_row_index_written = target_row_index;
					}

					// Update data mask fields if columns were added
					if(columns_added > 0) {

						$.WS_Form.this.data_grid_update_mask_row_lookups(object, object_id, meta_key);
					}

					// Determine the page that contains the start row, switch to it if needed
					var row_count_after = rows_paste.length;
					var pages_after = (rows_per_page_paste == 0) ? 1 : Math.ceil(row_count_after / rows_per_page_paste);
					var target_page = (rows_per_page_paste == 0) ? 0 : Math.floor(start_row_index / rows_per_page_paste);
					if(target_page > (pages_after - 1)) { target_page = pages_after - 1; }

					if((rows_per_page_paste != 0) && (target_page != page_paste)) {

						$.WS_Form.this.data_grid_group_page_set(group_paste, group_index_paste, target_page, object, object_id, meta_key, function() {

							element.render(read_only, start_row_index);
						});

					} else {

						element.render(read_only, start_row_index);
					}
				});

				// Rows - Sortable
				$('table.wsf-data-grid-table', obj).sortable({

					items: 'tbody tr',
					containment: 'parent',
					cursor: 'move',
					tolerance: 'pointer',
					handle: '[data-action="wsf-data-grid-row-sort"]',
					axis: 'y',
					cancel: '.wsf-ui-cancel, input[type=text]:not([readonly])',

					start: function(e, ui) {

						// Refresh sortable positions (to ensure li helpers vertical positioning is correct)
						$('table.wsf-data-grid-table', obj).sortable('refreshPositions');

						// Get index being dragged
						$.WS_Form.data_grid_index_dragged_from = (ui.helper.index());
					},

					stop: function(e, ui) {

						// Get meta value
						var meta_value = $.WS_Form.this.get_object_meta_value(object_data, meta_key);
						if(meta_value === false) { $.WS_Form.this.error('error_object_meta_value'); }

						// Get group
						var group_index = $(this).closest('.wsf-data-grid-group').attr('data-group-index');
						var group = meta_value.groups[group_index];

						// Get row offset
						var page = group.page;
						var rows_per_page = meta_value.rows_per_page;
						var row_offset = (page * rows_per_page);

						// Get index dragged to
						var row_index_old = row_offset + $.WS_Form.data_grid_index_dragged_from;
						var row_index_new = row_offset + (ui.item.index());

						// Move meta data index
						var rows = group.rows;
						if (row_index_new >= rows.length) {

							var k = row_index_new - rows.length;

							while ((k--) + 1) {
								rows.push(undefined);
							}
						}
						rows.splice(row_index_new, 0, rows.splice(row_index_old, 1)[0]);
					}
				});

				// Rows - Add
				$('[data-action="wsf-data-grid-row-add"] div', obj).on('click', function() {

					// Get group
					var group_index = $(this).closest('.wsf-data-grid-group').attr('data-group-index');
					var group = meta_value.groups[group_index];
					var rows_per_page = meta_value.rows_per_page;
					var page = (rows_per_page == 0) ? 0 : group.page;

					// Get columns
					var columns = meta_value.columns;

					// Get number of columns
					var column_count = columns.length;

					// Check rows element exists
					if(
						(group.rows === null) ||
						(typeof group.rows !== 'object')
					) {
						group.rows = [];
					}

					// Create blank row
					var rows = group.rows;

					// New data
					switch(meta_key_type_sub) {


						case 'action' :

							var data = [$.WS_Form.this.language('action_label_default'), JSON.stringify($.WS_Form.this.action_new())];
							break;

						default :

							var data = new Array(column_count).join('.').split('.');
					}

					var row = {

						'id':	$.WS_Form.this.data_grid_row_next_id(meta_value),
						'data':	data
					}

					// Push to data
					rows.push(row);
					var row_count = rows.length;

					// Get last page index
					var pages = (rows_per_page == 0) ? 1 : Math.ceil(row_count / rows_per_page);
					var page_last = (pages - 1);

					// If last page is not the current page, go to the last page
					if(page != page_last) {

						// Save new page
						$.WS_Form.this.data_grid_group_page_set(group, group_index, page_last, object, object_id, meta_key, function() {

							// Refresh data grid
							element.render(read_only, row_count - 1);
						});

					} else {

						// Refresh data grid
						element.render(read_only, row_count - 1);
					}

					// Open row
					if(meta_key_type_sub !== false) {

						// Get the newly added edit icon
						var obj = $('[data-action="wsf-data-grid-' + meta_key_type_sub + '-edit"]', obj).last();

						// Open edit row
						$.WS_Form.this.data_grid_row_open(obj, meta_key_type_sub, meta_value);
					}
				});

				// Rows - Delete
				$('[data-action="wsf-data-grid-row-delete"]', obj).on('click', function() {

					// Get row object
					var row_obj = $(this).closest('tr');

					var buttons = [

						{label:$.WS_Form.this.language('cancel'), action:'wsf-cancel'},
						{label:$.WS_Form.this.language('delete'), action:'wsf-confirm', class:'wsf-button-danger'}
					];

					var row_delete = function() {

						// Get group
						var group_index = row_obj.closest('.wsf-data-grid-group').attr('data-group-index');
						var group = meta_value.groups[group_index];

						// Get row offset
						var page = (rows_per_page == 0) ? 0 : group.page;
						var rows_per_page = meta_value.rows_per_page;
						var row_offset = (page * rows_per_page);
						var row_index = row_offset + row_obj.index();

						// Delete row
						delete group.rows[row_index];

						// Remove empty elements after delete
						group.rows = $.WS_Form.this.array_remove_empty(group.rows);

						// Refresh data grid
						element.render();
					}

					if(meta_key_type_sub !== false) {

						$.WS_Form.this.popover($.WS_Form.this.language('confirm_' + meta_key_type_sub + '_delete'), buttons, row_obj, row_delete);

					} else {

						row_delete();
					}

					row_obj.siblings('tr.wsf-ui-cancel').removeClass('wsf-ui-cancel');
				});

				// Bulk action
				$('[data-action="wsf-data-grid-bulk-action"]', obj).on('click', function() {

					// Get bulk action
					var bulk_action = $(this).siblings('select').first().val();

					// Get bulk action rows
					var bulk_action_rows = $(this).closest('.wsf-data-grid-group').find('input[data-action="wsf-data-grid-row-select"]:checked', obj).closest('tr');

					// Get group
					var group_index = $(this).closest('.wsf-data-grid-group').attr('data-group-index');
					var group = meta_value.groups[group_index];

					// Get row offset
					var page = group.page;
					var rows_per_page = meta_value.rows_per_page;
					var row_offset = (page * rows_per_page);

					// Bulk action row IDs
					var bulk_action_row_ids = [];

					switch(bulk_action) {

						case 'delete' :

							// Delete array indexes
							bulk_action_rows.each(function() {

								var row_index = row_offset + $(this).index();
								delete group.rows[row_index];
							});

							// Remove empty elements after delete
							group.rows = $.WS_Form.this.array_remove_empty(group.rows);

							break;

						case 'default' :
						case 'disabled' :
						case 'required' :
						case 'hidden' :

							// Set values
							bulk_action_rows.each(function() {

								var row_index = row_offset + $(this).index();
								group.rows[row_index][bulk_action] = 'on';
								bulk_action_row_ids.push(row_index);
							});

							break;

						case 'default_off' :
						case 'disabled_off' :
						case 'required_off' :
						case 'hidden_off' :

							bulk_action = bulk_action.replace('_off', '');

							// Set values
							bulk_action_rows.each(function() {

								var row_index = row_offset + $(this).index();
								delete group.rows[row_index][bulk_action];
								bulk_action_row_ids.push(row_index);
							});

							break;
					}

					// Refresh data grid
					element.render(false, false, bulk_action_row_ids);
				});

				// Bulk action - Select all / no rows
				$('[data-action="wsf-data-grid-row-select-all"]', obj).on('change', function() {

					var table = $(this).closest('table');
					var checked = $(this).is(':checked');

					if(checked) {

						$('input[data-action="wsf-data-grid-row-select"]', table).prop('checked', true);

					} else {

						$('input[data-action="wsf-data-grid-row-select"]', table).prop('checked', false);
					}

					$.WS_Form.this.data_grid_bulk_action_button(obj, object, object_id, meta_key);
				});

				// Bulk action - Select rows
				$('[data-action="wsf-data-grid-row-select"]', obj).on('change', function() {

					$.WS_Form.this.data_grid_bulk_action_button(obj, object, object_id, meta_key);
				});

				// Multiple
				obj.closest('.wsf-sidebar').find('[data-meta-key="multiple"]').on('change', function() {

					$.WS_Form.this.data_grid_bulk_action_button(obj, object, object_id, meta_key, true, element);
				});

				// Initial render
				$.WS_Form.this.data_grid_bulk_action_button(obj, object, object_id, meta_key);
			}

			// Update data mask fields
			$.WS_Form.this.data_grid_update_mask_row_lookups(object, object_id, meta_key);

			// Mark as initialized
			obj.addClass('wsf-data-grid-initialized');
		}

		// Render
		element.render();

		// Should data grid be hidden?
		var object = obj.attr('data-object');
		var object_id = obj.attr('data-id');
		var meta_key = obj.attr('data-meta-key');
		var meta_key_config = $.WS_Form.meta_keys[meta_key];
		var data_source = (typeof meta_key_config.data_source !== 'undefined') ? meta_key_config.data_source : false;

		if(data_source) {

			// Get object data
			var object_data = $.WS_Form.this.get_object_data(object, object_id, true);
			if(object_data === false) { $.WS_Form.this.error('error_object_data'); }

			// Render HTML
			var data_source_id = $.WS_Form.this.get_data_source_id(object_data);

			if(data_source_id != '') {

				$('.wsf-data-grid-groups', obj).hide();
			}
		}
	}

	// Data grid - Optimize
	$.WS_Form.prototype.data_grid_optimize = function(meta_value) {

		// Initial checks
		if(
			(meta_value === null) ||
			(typeof meta_value !== 'object') ||
			(typeof meta_value.groups !== 'object')
		) {
			return meta_value;
		}

		var groups = meta_value.groups;

		// Process groups
		for(var group_index in groups) {

			if(!groups.hasOwnProperty(group_index)) { continue; }

			var group = groups[group_index];

			// Check group
			if(
				(group === null) ||
				(typeof group !== 'object') ||
				(typeof group.rows !== 'object')
			) {
				delete meta_value.groups[group_index];

				continue
			}

			var rows = group.rows;

			// Process rows
			for(var row_index in rows) {

				if(!rows.hasOwnProperty(row_index)) { continue; }

				var row = rows[row_index];

				// Check row
				if(
					(row === null) ||
					(typeof row !== 'object') ||
					(typeof row.data !== 'object')
				) {
					delete meta_value.groups[group_index].rows[row_index];

					continue
				}

				// Delete default if blank
				if(
					(typeof row.default !== 'undefined') &&
					(row.default == '')
				) {
					delete meta_value.groups[group_index].rows[row_index].default;
				}

				// Delete required if blank
				if(
					(typeof row.required !== 'undefined') &&
					(row.required == '')
				) {
					delete meta_value.groups[group_index].rows[row_index].required;
				}

				// Delete hidden if blank
				if(
					(typeof row.hidden !== 'undefined') &&
					(row.hidden == '')
				) {
					delete meta_value.groups[group_index].rows[row_index].hidden;
				}

				// Delete disabled if blank
				if(
					(typeof row.disabled !== 'undefined') &&
					(row.disabled == '')
				) {
					delete meta_value.groups[group_index].rows[row_index].disabled;
				}
			}

			// Remove empty rows
			meta_value.groups[group_index].rows = $.WS_Form.this.array_remove_empty(meta_value.groups[group_index].rows);
		}

		// Remove empty gruoups
		meta_value.groups = $.WS_Form.this.array_remove_empty(meta_value.groups);

		return meta_value;
	}

	// Data source - Get data_source_id
	$.WS_Form.prototype.get_data_source_id = function(object_data) {

		// Get data source ID from object data
		var data_source_id = $.WS_Form.this.get_object_meta_value(object_data, 'data_source_id', '');

		// Check data source ID
		if(typeof $.WS_Form.data_sources[data_source_id] === 'undefined') { data_source_id = ''; }

		return data_source_id;
	}

	// Data source - Render
	$.WS_Form.prototype.data_source_render = function(obj, element) {

		// Get data grid attributes
		var object = obj.attr('data-object');
		var object_id = obj.attr('data-id');
		var meta_key = obj.attr('data-meta-key');
		var meta_key_config = $.WS_Form.meta_keys[meta_key];
		var data_source = (typeof meta_key_config.data_source !== 'undefined') ? meta_key_config.data_source : false;

		// Get object data
		var object_data = $.WS_Form.this.get_object_data(object, object_id, true);
		if(object_data === false) { $.WS_Form.this.error('error_object_data'); }

		// Get current data grid data
		var meta_value = $.WS_Form.this.get_object_meta_value(object_data, meta_key, '', true);

		// Render HTML
		var data_source_id = $.WS_Form.this.get_data_source_id(object_data);

		// Get data source meta
		var data_source_meta = $.WS_Form.data_sources[data_source_id];

		// Checks
		if(
			(typeof data_source_meta.fieldsets === 'undefined') ||
			(typeof data_source_meta.fieldsets[data_source_id] === 'undefined') ||
			(typeof data_source_meta.fieldsets[data_source_id].meta_keys === 'undefined')
		) {

			// No data source
			$('#wsf-data-source-meta', obj).html('');

			// Show data grid
			$('.wsf-data-grid-groups', obj).show();

			return;
		}

		// Run through each meta key
		for(var meta_key_index in data_source_meta.fieldsets[data_source_id].meta_keys) {

			if(!data_source_meta.fieldsets[data_source_id].meta_keys.hasOwnProperty(meta_key_index)) { continue; }

			var meta_key = data_source_meta.fieldsets[data_source_id].meta_keys[meta_key_index];

			// Check meta key exists
			if(typeof $.WS_Form.meta_keys[meta_key] === 'undefined') { continue; }

			// Check if meta key exists in object data, if it does, don't add it
			if(typeof object_data.meta[meta_key] !== 'undefined') { continue; }

			// Read meta key config to get default value
			var meta_key_config = $.WS_Form.meta_keys[meta_key];

			// Check for default value
			var value = (typeof meta_key_config.default !== 'undefined') ? meta_key_config.default : '';

			// Add to object_data
			object_data.meta[meta_key] = value;
		}

		// Build data source HTML
		var sidebar_html_return = this.sidebar_html(object, object_id, object_data, data_source_meta, false, false, true, false, false);

		// Set HTML
		$('#wsf-data-source-meta', obj).html(sidebar_html_return.html);

		// On change
		$('[data-meta-key="data_source_id"]', obj).on('change', function() {

			var data_source_id = $(this).val();

			$.WS_Form.this.object_data_update_by_meta_key(object, object_data, 'data_source_id');
			obj.removeAttr('data-sidebar-conditions-init');
			$.WS_Form.this.data_source_render(obj, element);

			if(data_source_id != '') {

				// Hide data grid if a data source is selected
				$('.wsf-data-grid-groups', obj).hide();

			} else {

				// Re-render
				element.render();
			}

			// Clear last api error
			$.WS_Form.this.data_source_last_api_error_clear(object_data);
		});

		// On get data
		$('[data-meta-key="data_source_get"]').on('click', function() {

			$.WS_Form.this.data_source_get(obj);
		});

		// Initialize data source
		this.sidebar_inits(sidebar_html_return.inits, obj, obj, object_data);
	}

	// Data source - Clear last API error
	$.WS_Form.prototype.data_source_last_api_error_clear = function(object_data) {

		// Check if there was an error
		var last_api_error = $.WS_Form.this.get_object_meta_value(object_data, 'data_source_last_api_error', '');
		if(last_api_error !== '') {

			// Make API call to clear last API error
			$.WS_Form.this.api_call('field/' + object_data.id + '/last-api-error/clear/', 'POST', false, function() {

				// Remove warning icon
				$('.wsf-field-wrapper[data-id="' + $.WS_Form.this.esc_selector(object_data.id) + '"] .wsf-data-source-error').remove();

				// Loader off
				$.WS_Form.this.loader_off();
			});
		}
	}

	// Data source - Get
	$.WS_Form.prototype.data_source_get = function(obj, page, status_bar) {

		if(typeof page === 'undefined') { page = 1; }

		// Get data grid attributes
		var object = obj.attr('data-object');
		var object_id = obj.attr('data-id');
		var meta_key = obj.attr('data-meta-key');
		var meta_key_config = $.WS_Form.meta_keys[meta_key];
		var data_source = (typeof meta_key_config.data_source !== 'undefined') ? meta_key_config.data_source : false;

		// Get object data
		var object_data = $.WS_Form.this.get_object_data(object, object_id, true);
		if(object_data === false) { $.WS_Form.this.error('error_object_data'); }

		// Get current data grid data
		var meta_value = $.WS_Form.this.get_object_meta_value(object_data, meta_key, '', true);

		// Render HTML
		var data_source_id = $.WS_Form.this.get_data_source_id(object_data);

		// Get data source meta
		var data_source_meta = $.WS_Form.data_sources[data_source_id];

		// Data source not set
		if(!data_source_id) { return; }

		// Save mask row lookups
		var mask_row_lookups = ['meta_key_value', 'meta_key_label', 'meta_key_price', 'meta_key_parse_variable'];
		for(var mask_row_lookup_index in mask_row_lookups) {

			if(!mask_row_lookups.hasOwnProperty(mask_row_lookup_index)) { continue; }

			var mask_row_lookup = mask_row_lookups[mask_row_lookup_index];

			var mask_row_lookup_meta_key = (typeof meta_key_config[mask_row_lookup] !== 'undefined') ? meta_key_config[mask_row_lookup] : false;

			if(mask_row_lookup_meta_key !== false) {

				this.object_data_update_by_meta_key(object, object_data, mask_row_lookup_meta_key);
			}
		}

		// Get data source meta
		var data_source_meta = $.WS_Form.data_sources[data_source_id];

		// Checks
		if(
			(typeof data_source_meta.endpoint_get === 'undefined') ||
			(typeof data_source_meta.fieldsets === 'undefined') ||
			(typeof data_source_meta.fieldsets[data_source_id] === 'undefined') ||
			(typeof data_source_meta.fieldsets[data_source_id].meta_keys === 'undefined')
		) {

			return;
		}

		// Page through response
		var max_num_pages = 1;

		// Build API parameters
		var params = {

			field_id: 	object_id,
			meta_key: 	meta_key,
			meta_value: meta_value,
			page: 		page
		};

		for(var meta_key_index in data_source_meta.fieldsets[data_source_id].meta_keys) {

			if(!data_source_meta.fieldsets[data_source_id].meta_keys.hasOwnProperty(meta_key_index)) { continue; }

			var meta_key_single = data_source_meta.fieldsets[data_source_id].meta_keys[meta_key_index];

			this.object_data_update_by_meta_key(object, object_data, meta_key_single);

			// Check if meta key exists in object data, if it does, don't add it
			if(typeof object_data.meta[meta_key_single] !== 'undefined') {

				params[meta_key_single] = object_data.meta[meta_key_single];
			}
		}

		// Update data grid
		this.object_data_update_by_meta_key(object, object_data, meta_key);

		// Set status bar
		if(typeof status_bar === 'undefined') {

			// Create status bar for this file
			var status_bar = new this.upload_status_bar(this, obj, true, false, false)

			// Populate status_bar
			status_bar.populate(data_source_meta.label_retrieving);

			// Set initial progress
			status_bar.set_progress(0);

			// Show upload window (sidebar drop zone under sub-nav)
			$('.wsf-object-upload-intro', obj).hide();
			var data_source_upload_window = $('.wsf-data-grid-upload-csv-window', obj);
			data_source_upload_window.data('wsf-sidebar', obj.closest('.wsf-sidebar'));
			$.WS_Form.this.sidebar_upload_dropzone_show(data_source_upload_window);

			// Disable button
			$('[data-meta-key="data_source_get"]', obj).prop('disabled', true);
		}

		// Show data grid
		$('.wsf-data-grid-groups', obj).show();

		// Loader on
		$.WS_Form.this.loader_on();

		// Retrieve data
		this.api_call(data_source_meta.endpoint_get, 'POST', params, function(response) {

			if(typeof response.meta_value !== 'object') { $.WS_Form.this.error('data_grid_data_source_error'); }

			// Process page
			var max_num_pages = (typeof response.max_num_pages !== 'undefined') ? response.max_num_pages : 1;

			// Set status
			var progress = (max_num_pages > 1) ? Math.round((page / (max_num_pages - 1)) * 100) : 100;
			status_bar.set_progress(progress);

			if(page === 1) {

				// Write to meta data
				$.WS_Form.this.object_data_scratch.meta[meta_key] = response.meta_value;

			} else {

				// Append group data
				for(var group_index in response.meta_value.groups) {

					if(!response.meta_value.groups.hasOwnProperty(group_index)) { continue; }

					var group = response.meta_value.groups[group_index];

					if(typeof group.rows === 'undefined') { continue; }

					for(var row_index in response.meta_value.groups[group_index].rows) {

						if(!response.meta_value.groups[group_index].rows.hasOwnProperty(row_index)) { continue; }

						var row = response.meta_value.groups[group_index].rows[row_index];

						$.WS_Form.this.object_data_scratch.meta[meta_key].groups[group_index].rows.push(row);
					}
				}
			}

			if(page < max_num_pages) {

				// Retrieve next page
				$.WS_Form.this.data_source_get(obj, ++page, status_bar);

			} else {

				// Check for meta keys (Used to set column selections)
				if(typeof response.meta_keys === 'object') {

					for(var meta_key_single in response.meta_keys) {

						if(!response.meta_keys.hasOwnProperty(meta_key_single)) { continue; }

						$.WS_Form.this.object_data_scratch.meta[meta_key_single] = response.meta_keys[meta_key_single];
					}
				}

				// Update data mask fields
				$.WS_Form.this.data_grid_update_mask_row_lookups(object, object_id, meta_key);

				// Deselect data source?
				var deselect_data_source_id = (typeof response.deselect_data_source_id !== 'undefined') ? response.deselect_data_source_id : '';
				if(deselect_data_source_id) {

					$.WS_Form.this.object_data_scratch.meta.data_source_id = '';
				}

				// Complete
				status_bar.set_phase('done');

				// Pause on complete before rendering data grid
				setTimeout(function() {

					var data_grid_el = obj.closest('.wsf-data-grid')[0];
					var obj_sidebar_inner = obj.closest('.wsf-sidebar-inner');

					data_grid_el.render(!deselect_data_source_id);

					// Avoid focus/scrollIntoView fighting sidebar scroll after the grid re-renders
					if(
						document.activeElement &&
						obj_sidebar_inner.length &&
						obj_sidebar_inner[0].contains(document.activeElement)
					) {

						document.activeElement.blur();
					}

					obj_sidebar_inner.scrollTop(0);

				}, 2000);

				// Clear last api error
				$.WS_Form.this.data_source_last_api_error_clear(object_data);

				// Loader off
				$.WS_Form.this.loader_off();
			}

		}, function(data) {

			status_bar.set_phase('error');

			// Show error message
			if(typeof data.error_message !== 'undefined') { $.WS_Form.this.data_source_error(object_data, data); }

			// Pause on failed before clearing progress widget
			setTimeout(function() {

				// Render data grid
				obj.closest('.wsf-data-grid')[0].render(true);

				// Hide data grid if a data source is selected
				$('.wsf-data-grid-groups', obj).hide();

				// Enable button
				$('[data-meta-key="data_source_get"]', obj).prop('disabled', false);

				// Loader off
				$.WS_Form.this.loader_off();
			}, 2000);
		});
	}

	// Data source - Error
	$.WS_Form.prototype.data_source_error = function(field, last_api_error) {

		// Build data source error
		var error_message_array = [];
		error_message_array.push(this.language('data_grid_data_source_error_last_field', field.label + ' (' + this.language('data_grid_data_source_error_last_field_id', field.id) + ')'));
		error_message_array.push(this.language('data_grid_data_source_error_last_source', last_api_error.data_source_label));
		error_message_array.push(this.language('data_grid_data_source_error_last_date', last_api_error.date));
		error_message_array.push(this.language('data_grid_data_source_error_last_error', last_api_error.error_message));
		var last_api_error_message = error_message_array.join('<br />');

		// Show error
		this.error('data_grid_data_source_error_last', last_api_error_message);
	}

	// Data grid - Clear rows (Keep columns for mapping purposes)
	$.WS_Form.prototype.data_grid_clear_rows = function(meta_key) {

		// Get default value as fallback
		var meta_key_config = $.WS_Form.meta_keys[meta_key];
		if(typeof meta_key_config.default === 'undefined') { return; }

		// Get current value
		var meta_value = this.get_object_meta_value(this.object_data_scratch, meta_key, $.extend(true, {}, meta_key_config.default));

		// Clear rows
		if(
			(typeof meta_value.groups === 'object') &&
			(typeof meta_value.groups[0] === 'object') &&
			(typeof meta_value.groups[0].rows === 'object')
		) {

			// Run through each group and reset the rows
			for(var group_index in meta_value.groups) {

				meta_value.groups[group_index].rows = [];
			}
		}

		// Set meta value
		this.set_object_meta_value(this.object_data_scratch, meta_key, meta_value);
	}

	// Data grid - Open row
	$.WS_Form.prototype.data_grid_row_open = function(obj_edit, row_type, meta_value) {

		// Delete row if it exists
		if($('.wsf-hidden-table-row').length) {

			// Enable row sorting
			$('[data-action="wsf-data-grid-row-sort"]').removeClass('wsf-ui-cancel');

			// Save
			switch(row_type) {

				case 'action' :

					this.action_save();

					break;

			}

			// Remove old row
			$('.wsf-hidden-table-row').remove();

			// If user is click on same row we just closed, then return
			var same_row_type = obj_edit.hasClass('wsf-data-grid-row-open');

			// Remove open class
			$('.wsf-data-grid-row-open').removeClass('wsf-data-grid-row-open');

			if(same_row_type) { return; }
		}

		// Disable row sorting
		$('[data-action="wsf-data-grid-row-sort"]').addClass('wsf-ui-cancel');

		obj_edit.addClass('wsf-data-grid-row-open');

		// Get group
		var group_index = obj_edit.closest('.wsf-data-grid-group').attr('data-group-index');
		var group = meta_value.groups[group_index];

		var rows = group.rows;

		// Get row offset
		var page = group.page;
		var rows_per_page = meta_value.rows_per_page;
		var row_offset = (page * rows_per_page);

		// Get data position
		var row_index = row_offset + (obj_edit.closest('tr').index());

		var row = rows[row_index];

		// Create row
		var closest_tr = obj_edit.closest('tr');
		var td_count = $('td', closest_tr).length;
		var row_html = '<tr id="wsf-' + row_type + '-tr" class="wsf-hidden-table-row"><td></td><td></td><td class="wsf-hidden-table-cell"><div></div></td><td></td><td></td><td></td></tr>';
		$(row_html).insertAfter(closest_tr).css('display', 'table-row');

		// Get data
		switch(row_type) {

			case 'action' :

				this.action_data = row.data;
				this.action_render_from_data();

				// Normalize row data, then treat as baseline (viewing is not a change)
				this.action_save();
				this.sidebar_meta_checksum_set('action');
				break;

		}
	}

	// Data grid - Clone row
	$.WS_Form.prototype.data_grid_row_clone = function(obj_clone, obj, object, object_id, element, meta_value, meta_key_type_sub) {

		// Run through each of the field meta and set it
		for(var key in this.object_meta_cache) {

			if(!this.object_meta_cache.hasOwnProperty(key)) { continue; }

			// Get meta_key
			var meta_key = this.object_meta_cache[key].meta_key;

			// Update object data
			this.object_data_update_by_meta_key(object, this.object_data_scratch, meta_key);
		}

		// Get row object
		var row_obj = obj_clone.closest('tr');

		// Get group
		var group_obj = row_obj.closest('.wsf-data-grid-group');
		var group_index = group_obj.attr('data-group-index');
		var group = meta_value.groups[group_index];

		// Close any open rows
		$('.wsf-hidden-table-row', group_obj).remove();

		// Get row offset
		var page = (rows_per_page == 0) ? 0 : group.page;
		var rows = group.rows;
		var rows_per_page = meta_value.rows_per_page;
		var row_offset = (page * rows_per_page);
		var row_index = row_offset + row_obj.index();

		// Get row we are cloning
		var row = $.extend(true, {}, rows[row_index]);
		row.id = $.WS_Form.this.data_grid_row_next_id(meta_value);
		row.data[0] = row.data[0] + ' (Copy)';

		// Add duplicate row beneath current row
		rows.splice(row_index + 1, 0, row);

		// Reset indexes and IDs
		var rows_temp = [];
		for (var row_key in rows) {

			rows_temp.push(rows[row_key]);
		}
		rows = rows_temp;	// Write back to meta_value

		// Set new row index
		row_index++;

		// Get row count
		var row_count = rows.length;

		// Get last page index
		var pages = (rows_per_page == 0) ? 1 : Math.ceil(row_count / rows_per_page);
		var page_last = (pages - 1);

		// If last page is not the current page, go to the last page
		if(page != page_last) {

			// Save new page
			this.data_grid_group_page_set(group, group_index, page_last, object, object_id, meta_key, function() {

				// Refresh data grid
				element.render(false, row_index);
			});

		} else {

			// Refresh data grid
			element.render(false, row_index);
		}

		// Open row
		if(meta_key_type_sub !== false) {

			// Get the newly added edit icon
			var obj_edit = $('tr[data-index="' + this.esc_selector(row_index) + '"] td [data-action="wsf-data-grid-' + this.esc_selector(meta_key_type_sub) + '-edit"]', obj).first();

			// Open edit row
			this.data_grid_row_open(obj_edit, meta_key_type_sub, meta_value);
		}
	}

	// Data grid - Expand
	// Data grid - Parse clipboard text into a 2D array (rows of cells)
	// Auto-detects delimiter: tab (TSV from spreadsheets) preferred over comma (CSV).
	// Supports RFC 4180-style quoted fields with "" as an escaped quote.
	$.WS_Form.prototype.data_grid_parse_clipboard = function(text) {

		// Normalize line endings handled inline (CR is skipped, LF terminates rows)
		if(typeof text !== 'string') { return []; }

		// Strip UTF-8 BOM if present
		if(text.charCodeAt(0) === 0xFEFF) { text = text.substring(1); }

		// Detect delimiter: tab wins over comma (Excel/Sheets default copy is TSV)
		var delimiter;
		if(text.indexOf('\t') !== -1) {

			delimiter = '\t';

		} else if(text.indexOf(',') !== -1) {

			delimiter = ',';

		} else {

			delimiter = '\t';
		}

		var rows = [];
		var row = [];
		var cell = '';
		var in_quotes = false;
		var i = 0;
		var len = text.length;

		while(i < len) {

			var c = text.charAt(i);

			if(in_quotes) {

				if(c === '"') {

					// Escaped quote
					if((i + 1) < len && text.charAt(i + 1) === '"') {

						cell += '"';
						i += 2;
						continue;
					}

					in_quotes = false;
					i++;
					continue;
				}

				cell += c;
				i++;
				continue;
			}

			if(c === '"') {

				in_quotes = true;
				i++;
				continue;
			}

			if(c === delimiter) {

				row.push(cell);
				cell = '';
				i++;
				continue;
			}

			if(c === '\r') {

				// Treat CRLF as a single newline; standalone CR also ends a row
				if((i + 1) < len && text.charAt(i + 1) === '\n') {

					row.push(cell);
					rows.push(row);
					row = [];
					cell = '';
					i += 2;
					continue;
				}

				row.push(cell);
				rows.push(row);
				row = [];
				cell = '';
				i++;
				continue;
			}

			if(c === '\n') {

				row.push(cell);
				rows.push(row);
				row = [];
				cell = '';
				i++;
				continue;
			}

			cell += c;
			i++;
		}

		// Push final cell/row
		if((cell !== '') || (row.length > 0)) {

			row.push(cell);
			rows.push(row);
		}

		// Drop a single trailing empty row (caused by a trailing newline)
		if((rows.length > 0) && (rows[rows.length - 1].length === 1) && (rows[rows.length - 1][0] === '')) {

			rows.pop();
		}

		return rows;
	}

	$.WS_Form.prototype.data_grid_row_next_id = function(meta_value) {

		var row_id = 0;
		var groups = meta_value.groups;

		for(var group_index in groups) {

			if(!groups.hasOwnProperty(group_index)) { continue; }

			var group = groups[group_index];

			var rows = group.rows;

			for(var row_index in rows) {

				if(!rows.hasOwnProperty(row_index)) { continue; }

				var row = rows[row_index];

				// Error checking
				if(row === null) { continue; }
				if(typeof row.id == 'undefined') { this.error('error_data_grid_row_id'); }

				// Get row ID
				var id = parseInt(row.id, 10);

				// If higher row ID found, set row_id
				if(id > row_id) { row_id = id; }
			}
		}

		// Increment row ID
		row_id++;

		return row_id;
	}

	// Data grid - Uploader
	$.WS_Form.prototype.data_grid_upload_csv = function(object, object_id, meta_key, files, obj, error_callback) {

		// Hide H1
		$('.wsf-object-upload-intro', obj).hide();

		if(files.length == 0) {

			if(typeof error_callback === 'function') { error_callback(); }

			return false;
		}

		// Create form data
		var form_data = new FormData();
		form_data.append('id', this.form_id);
		form_data.append('file', files[0]);
		form_data.append('meta_key', meta_key);
		form_data.append(ws_form_settings.wsf_nonce_field_name, ws_form_settings.wsf_nonce);

		// Create status bar for this file
		var status_bar = new this.upload_status_bar(this, obj)

		// Populate status_bar
		status_bar.populate(files[0].name, files[0].size);

		// Send file to the server using AJAX
		this.data_grid_upload_csv_ajax(object, object_id, form_data, status_bar, obj, function(response) {

			// If successful, run complete
			$.WS_Form.this.data_grid_upload_csv_complete(object, object_id, meta_key, response.data, obj);
		}, error_callback);
	}

	// Date grid - Uploader complete
	$.WS_Form.prototype.data_grid_upload_csv_complete = function(object, object_id, meta_key, meta_value, obj) {

		// Optimize data
		meta_value = $.WS_Form.this.data_grid_optimize(meta_value);

		// Write to meta data
		$.WS_Form.this.object_data_scratch.meta[meta_key] = meta_value;

		// Update data mask fields (With reset - Resets the meta_values to 0 on the data_grid_fields)
		$.WS_Form.this.data_grid_update_mask_row_lookups(object, object_id, meta_key, true);

		// Render data grid
		obj.closest('.wsf-data-grid')[0].render();
	}

	// Data grid - Download CSV
	$.WS_Form.prototype.data_grid_download_csv = function(object, object_id, meta_key, group_index, use_scratch) {

		if(typeof use_scratch === 'undefined') { use_scratch = true; }

		// Should we use the scratch data? If so we need to send it to the API request
		if(use_scratch) {

			// Build meta_value_json
			var object_data = $.WS_Form.this.get_object_data(object, object_id, true);
			if(object_data === false) { $.WS_Form.this.error('error_object_data'); }

			// Get current data grid data
			var meta_value = $.WS_Form.this.get_object_meta_value(object_data, meta_key, false);
			if(meta_value === false) { $.WS_Form.this.error('error_object_meta_value'); }
			var meta_value_json = encodeURIComponent(JSON.stringify(meta_value));
		}

		// Build downloader
		var downloader_html = '<form id="wsf-data-grid-downloader" action="' + this.esc_attr(ws_form_settings.url_ajax + object + '/' + object_id) + '/download/csv" method="post">';

		downloader_html += '<input type="hidden" name="form_id" value="' + this.esc_attr(this.form_id) + '" />';
		downloader_html += '<input type="hidden" name="meta_key" value="' + this.esc_attr(meta_key) + '" />';
		downloader_html += '<input type="hidden" name="group_index" value="' + this.esc_attr(group_index) + '" />';
		downloader_html += '<input type="hidden" name="_wpnonce" value="' + this.esc_attr(ws_form_settings.x_wp_nonce) + '" />';
		downloader_html += '<input type="hidden" name="' + this.esc_attr(ws_form_settings.wsf_nonce_field_name) + '" value="' + this.esc_attr(ws_form_settings.wsf_nonce) + '" />';

		if(use_scratch) {

			downloader_html += '<input type="hidden" name="meta_value" value="' + this.esc_attr(meta_value_json) + '" />';
		}

		downloader_html += '</form>';

		// Inject into body
		var downloader = $('body').append(downloader_html);

		// Submit
		$('#wsf-data-grid-downloader').trigger('submit');

		// Remove
		$('#wsf-data-grid-downloader').remove();
	}

	// Convert an object to a CSV encoded string
	$.WS_Form.prototype.object_to_csv = function(object) {

		var data_array = new Array;

		for (var o in object) {

			var cell = object[o];

			if(cell.indexOf(',') != -1) {

				cell = this.replace_all(cell, /"/g, '""');
				cell = '"' + cell + '"';
			}

			data_array.push(cell);
		}

		return data_array.join(',') + '\r\n';
	}

	// Data grid - Uploaded CSV - AJAX request
	$.WS_Form.prototype.data_grid_upload_csv_ajax = function(object, object_id, form_data, status_bar, obj, success_callback, error_callback) {

		var url = ws_form_settings.url_ajax + object + '/' + object_id + '/upload/csv';

		var jqXHR = $.ajax({

			beforeSend: function(xhr) {

				xhr.setRequestHeader('X-WP-Nonce', ws_form_settings.x_wp_nonce);
			},

			xhr: function() {

				// Upload progress
				var xhrobj = $.ajaxSettings.xhr();
				if (xhrobj.upload) {

					xhrobj.upload.addEventListener('progress', function(e) {

						var percent = 0;
						var position = e.loaded || e.position;
						var total = e.total;
						if (e.lengthComputable) {
							percent = Math.ceil(position / total * 100);
						}

						status_bar.set_progress(percent);

					}, false);
				}

				return xhrobj;
			},

			url: url,
			type: 'POST',
			contentType: false,
			processData: false,
			cache: false,
			data: form_data,

			success: function(response) {

				status_bar.set_phase('done');

				setTimeout(function() {

					if(typeof success_callback === 'function') { success_callback(response); }
				}, 2000);
			},

			error: function(response) {

				status_bar.set_phase('error');

				setTimeout(function() {

					// Process error
					$.WS_Form.this.api_call_error_handler(response, url, error_callback);
				}, 2000);
			}
		});

		status_bar.set_abort(jqXHR);
	}

	// Import / upload progress widget (ring card)
	$.WS_Form.prototype.upload_status_bar = function(ws_this, obj, render_file_name, render_file_size, render_abort) {

		if(typeof render_file_name === 'undefined') { render_file_name = true; }
		if(typeof render_file_size === 'undefined') { render_file_size = false; }
		if(typeof render_abort === 'undefined') { render_abort = true; }

		var circ = 94.2;
		var progress_widget = this;

		// Single instance — clear previous progress widgets
		$('.wsf-uploads', obj).empty();

		// Build ring progress card
		this.status_bar = $(
			'<div class="wsf-import-progress">' +
				'<div class="wsf-import-progress-row">' +
					'<div class="wsf-import-progress-ring-wrap">' +
						'<svg class="wsf-import-progress-ring" width="38" height="38" viewBox="0 0 38 38" aria-hidden="true">' +
							'<circle class="wsf-import-progress-ring-track" cx="19" cy="19" r="15" fill="none" stroke-width="4"/>' +
							'<circle class="wsf-import-progress-ring-value" cx="19" cy="19" r="15" fill="none" stroke-width="4" stroke-linecap="round" stroke-dasharray="' + circ + '" stroke-dashoffset="' + circ + '" transform="rotate(-90 19 19)"/>' +
						'</svg>' +
						'<svg class="wsf-import-progress-icon wsf-import-progress-icon-check" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>' +
						'<svg class="wsf-import-progress-icon wsf-import-progress-icon-error" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>' +
					'</div>' +
					'<div class="wsf-import-progress-meta">' +
						(render_file_name ? '<div class="wsf-import-progress-name"></div>' : '') +
						'<div class="wsf-import-progress-status-row">' +
							'<div class="wsf-import-progress-status"></div>' +
							(render_abort ? '<button type="button" class="wsf-import-progress-abort">' + ws_this.language('cancel') + '</button>' : '') +
						'</div>' +
					'</div>' +
				'</div>' +
			'</div>'
		);

		this.ring_svg = $('.wsf-import-progress-ring', this.status_bar);
		this.ring_progress = $('.wsf-import-progress-ring-value', this.status_bar);
		this.ring_check = $('.wsf-import-progress-icon-check', this.status_bar);
		this.ring_error = $('.wsf-import-progress-icon-error', this.status_bar);
		this.status_label = $('.wsf-import-progress-status', this.status_bar);
		this.file_name = render_file_name ? $('.wsf-import-progress-name', this.status_bar) : false;
		this.file_size = false;
		this.abort = render_abort ? $('.wsf-import-progress-abort', this.status_bar) : false;
		this.phase = 'uploading';

		$('.wsf-uploads', obj).append(this.status_bar);

		this.set_phase = function(phase) {

			progress_widget.phase = phase;

			progress_widget.ring_svg.removeClass('wsf-import-progress-ring-spin');
			progress_widget.ring_check.hide();
			progress_widget.ring_error.hide();
			progress_widget.ring_progress.show();
			progress_widget.status_label.removeClass('wsf-import-progress-status-done wsf-import-progress-status-error');

			switch(phase) {

				case 'importing' :

					progress_widget.ring_progress.attr({
						'stroke-dasharray': '24 70',
						'stroke-dashoffset': '0'
					});
					progress_widget.ring_svg.addClass('wsf-import-progress-ring-spin');
					progress_widget.status_label.html(ws_this.language('importing'));
					if(progress_widget.abort !== false) { progress_widget.abort.hide(); }
					break;

				case 'done' :

					progress_widget.ring_progress.hide();
					progress_widget.ring_check.show();
					progress_widget.status_label.addClass('wsf-import-progress-status-done').html(ws_this.language('import_complete'));
					if(progress_widget.abort !== false) { progress_widget.abort.hide(); }
					break;

				case 'error' :

					progress_widget.ring_progress.hide();
					progress_widget.ring_error.show();
					progress_widget.status_label.addClass('wsf-import-progress-status-error').html(ws_this.language('import_failed'));
					if(progress_widget.abort !== false) { progress_widget.abort.hide(); }
					break;

				default :

					progress_widget.ring_progress.attr({
						'stroke-dasharray': circ,
						'stroke-dashoffset': circ
					});
					progress_widget.status_label.html(ws_this.language('uploading'));
					if(progress_widget.abort !== false) { progress_widget.abort.show(); }
			}
		};

		this.set_progress = function(progress) {

			progress = parseInt(progress, 10);
			if(isNaN(progress)) { progress = 0; }
			if(progress < 0) { progress = 0; }
			if(progress > 100) { progress = 100; }

			if(progress_widget.phase === 'uploading') {

				progress_widget.ring_progress.attr('stroke-dashoffset', (circ - ((progress / 100) * circ)).toFixed(1));

				if(progress >= 100) {

					progress_widget.set_phase('importing');
				}
			}
		};

		this.populate = function(file_name, file_size) {

			if(progress_widget.file_name !== false) {

				progress_widget.file_name.text(file_name);
			}

			// file_size kept for caller compatibility; ring card does not render size
			if(typeof file_size !== 'undefined') { /* no-op */ }
		};

		this.set_abort = function(jqxhr) {

			if(progress_widget.abort === false) { return; }

			progress_widget.abort.off('click.wsf_import_progress').on('click.wsf_import_progress', function(e) {

				e.preventDefault();
				e.stopPropagation();

				jqxhr.abort();
				progress_widget.set_phase('error');
			});
		};

		// Initial phase
		this.set_phase('uploading');
	}

	// Data grid - Common CSV / column labels for heuristic mask mapping (lowercase)
	$.WS_Form.prototype.data_grid_mask_field_header_aliases = function(data_mask_field) {

		var df = String(data_mask_field).toLowerCase();

		if(df === 'wsf-data-grid-auto-group') { return false; }

		if(df.indexOf('parse_variable') !== -1 || df === 'meta_key_parse_variable') {

			return ['parse variable', 'variable', 'action variable', 'action', 'parse'];
		}

		if(df.indexOf('field_price') !== -1 || df === 'meta_key_price') {

			return ['price', 'cost', 'amount', 'fee'];
		}

		if(df.indexOf('field_label') !== -1 || df.indexOf('field_text') !== -1 || df === 'meta_key_label') {

			return ['label', 'labels', 'text', 'name', 'title', 'display', 'description'];
		}

		if(df.indexOf('field_value') !== -1 || df === 'meta_key_value') {

			return ['value', 'values', 'val', 'key', 'slug', 'id', 'stored value', 'option value', 'data'];
		}

		return false;
	}

	// Data grid - First column whose label exactly matches a header alias (case-insensitive trim)
	$.WS_Form.prototype.data_grid_guess_mask_column_id_from_headers = function(columns, data_mask_field) {

		var aliases = $.WS_Form.this.data_grid_mask_field_header_aliases(data_mask_field);
		if((aliases === false) || (aliases.length === 0)) { return false; }

		for(var column_key in columns) {

			if(!columns.hasOwnProperty(column_key)) { continue; }
			if(typeof columns[column_key] === 'function') { continue; }

			var column = columns[column_key];
			if((typeof column.label === 'undefined') || (column.label === null)) { continue; }

			var label_norm = String(column.label).trim().toLowerCase();
			if(label_norm === '') { continue; }

			for(var i = 0; i < aliases.length; i++) {

				if(label_norm === aliases[i]) { return column.id; }
			}
		}

		return false;
	}

	// Data grid - Update data mask fields (Updates the select dropdowns with the column headings)
	$.WS_Form.prototype.data_grid_update_mask_row_lookups = function(object, object_id, meta_key, meta_value_reset) {

		// Only run this on fields
		if(object !== 'field') { return false; }

		// Check for meta_value_reset
		if(typeof meta_value_reset === 'undefined') { meta_value_reset = false; }

		// Get object data of scratch field
		var object_data = $.WS_Form.this.get_object_data(object, object_id, true);
		if(object_data === false) { $.WS_Form.this.error('error_object_data'); }

		// Get data grid data of original old
		var meta_value = $.WS_Form.this.get_object_meta_value(object_data, meta_key, false);
		if(meta_value === false) { $.WS_Form.this.error('error_object_meta_value'); }

		// Get columns
		var columns = meta_value.columns;

		// Get field type
		var field_type = object_data.type;

		// Get field type config
		var field_type_config = $.WS_Form.field_type_cache[field_type];

		if(typeof field_type_config.mask_row_lookups !== 'undefined') {

			// Read data mask fields
			var mask_row_lookups = field_type_config.mask_row_lookups;

			// Include auto group select
			mask_row_lookups.push('wsf-data-grid-auto-group');

			// Run through each data mask field
			for(var data_mask_field_key in mask_row_lookups) {

				if(!mask_row_lookups.hasOwnProperty(data_mask_field_key)) { continue; }
				if(typeof mask_row_lookups[data_mask_field_key] === 'function') { continue; }

				// Get data mask field ID
				var data_mask_field = mask_row_lookups[data_mask_field_key];

				// Is this the auto group select?
				var auto_group = (data_mask_field == 'wsf-data-grid-auto-group');

				// Get current value
				var meta_value = auto_group ? '' : this.get_object_meta_value(object_data, data_mask_field, 0);

				// Get object for data mask field
				var data_mask_field_object = $('#wsf-sidebar-' + this.esc_selector(object) + ' [' + (auto_group ? 'data-action' : 'data-meta-key') + '="' + this.esc_selector(data_mask_field) + '"]');

				// Clear contents of data mask field
				data_mask_field_object.empty();

				// Build options array
				var options_array = [];
				var meta_value_found = false;
				for(var column_key in columns) {

					if(!columns.hasOwnProperty(column_key)) { continue; }
					if(typeof columns[column_key] === 'function') { continue; }

					var column = columns[column_key];

					if(parseInt(column.id) == parseInt(meta_value, 10)) { meta_value_found = true; }

					options_array.push({

						'value': column.id,
						'text': column.label
					});
				}

				// If the current meta value (column ID) is no longer found (e.g. Column deleted) reset meta_value to default
				if(!meta_value_found || meta_value_reset) {

					var chosen_column_id = false;

					if(!auto_group) {

						chosen_column_id = $.WS_Form.this.data_grid_guess_mask_column_id_from_headers(columns, data_mask_field);
					}

					if(chosen_column_id !== false) {

						this.set_object_meta_value(object_data, data_mask_field, String(chosen_column_id));
						meta_value = String(chosen_column_id);

					} else {

						// Get default value
						if(typeof $.WS_Form.meta_keys[data_mask_field] !== 'undefined') {

							var meta_key_config = $.WS_Form.meta_keys[data_mask_field];
							var default_value = (typeof meta_key_config.default !== 'undefined') ? meta_key_config.default : 0;

							// If default value is larger than the number of available columns, set it to zero
							if(default_value > column_key) { default_value = '0'; }

						} else {

							default_value = '0';
						}

						this.set_object_meta_value(object_data, data_mask_field, default_value);
						meta_value = default_value;
					}
				}

				// Sort array
				options_array.sort(function(a, b) {

					if(a.text < b.text) return -1;
					if(a.text > b.text) return 1;

					return 0;
				});

				// Built options HTML
				var options_html = auto_group ? '<option value="">' + this.language('data_grid_group_auto_group_select') + "</option>\n" : '';
				for(var options_array_key in options_array) {

					if(!options_array.hasOwnProperty(options_array_key)) { continue; }
					if(typeof options_array[options_array_key] === 'function') { continue; }

					var option_value = options_array[options_array_key].value;
					var option_selected = auto_group ? '' : ((parseInt(option_value, 10) == parseInt(meta_value, 10)) ? ' selected' : '');
					var option_text = options_array[options_array_key].text;
					options_html += '<option value="' + this.esc_attr(option_value) + '"' + option_selected + '>' + this.esc_html(option_text) + "</option>\n";
				}

				data_mask_field_object.html(options_html);
			}
		}
	}

	// Data grid - Bulk action button
	$.WS_Form.prototype.data_grid_bulk_action_button = function(obj, object, object_id, meta_key, default_check, element) {

		if(typeof default_check === 'undefined') { default_check = false; }
		if(typeof element === 'undefined') { element = false; }

		// Determine whether you can multi-select default values
		var has_multiple = obj.closest('.wsf-sidebar').find('[data-meta-key="multiple"]').length;
		var multiple = obj.closest('.wsf-sidebar').find('[data-meta-key="multiple"]:checked').length;

		// Run through each group
		var groups_obj = $('.wsf-data-grid-group', obj).each(function() {

			// If multiple defaults are not supported, then ensure only on row is set as default
			if(!multiple && default_check) {

				// Get object data of scratch field
				var object_data = $.WS_Form.this.get_object_data(object, object_id, true);
				if(object_data === false) { $.WS_Form.this.error('error_object_data'); }

				// Get data grid data of scratch
				var meta_value = $.WS_Form.this.get_object_meta_value(object_data, meta_key, false);
				if(meta_value === false) { $.WS_Form.this.error('error_object_meta_value'); }

				// Get group
				var group_index = $(this).attr('data-group-index');
				var group = meta_value.groups[group_index];
				var rows = group.rows;

				// Check to see if number of default rows > 1
				var default_row_count = 0;
				for(var row_index in rows) {

					if(!rows.hasOwnProperty(row_index)) { continue; }

					if(rows[row_index].default != '') { default_row_count++; }
					if(default_row_count > 1) { break; }
				}

				// More than one default row
				if(default_row_count > 0) {

					var default_row_count = 0;
					for(var row_index in rows) {

						if(!rows.hasOwnProperty(row_index)) { continue; }

						if(rows[row_index].default != '') {

							default_row_count++;

							// Remove any default rows after the first default
							if(default_row_count > 1) { rows[row_index].default = ''; }
						}
					}

					if(element !== false) { element.render(); }
				}
			}

			// Get all checked bulk action checkboxes
			var checked = $('[data-action="wsf-data-grid-row-select"]:checked', $(this));

			// Get bulk action button object
			var bulk_action_button = $('[data-action="wsf-data-grid-bulk-action"]', $(this));

			// Get bulk action select object
			var bulk_action_select = bulk_action_button.siblings('select');

			// Set button disabled attribute
			bulk_action_button.prop('disabled', (checked.length == 0));

			// Set select attribute
			bulk_action_select.prop('disabled', (checked.length == 0));

			// If multiple is not enabled and more than one bulk action checkbox is checked, disable the default option in bulk edit options
			var default_disabled = (has_multiple && !multiple && (checked.length > 1));
			if(default_disabled) {

				$('option[value="default"]', bulk_action_select).prop('disabled', true);

			} else {

				$('option[value="default"]', bulk_action_select).prop('disabled', false);
			}
		});
	}

	// Data grid - Next group id (max existing + 1) for new groups
	$.WS_Form.prototype.data_grid_group_id_next = function(meta_value) {

		var id_max = -1;
		if(
			(typeof meta_value === 'undefined') ||
			(typeof meta_value.groups === 'undefined')
		) { return 0; }

		var groups = meta_value.groups;
		for(var i = 0; i < groups.length; i++) {

			var g = groups[i];
			if(!g) { continue; }

			if(
				(typeof g.id !== 'undefined') &&
				(g.id !== '') &&
				(g.id !== null)
			) {

				var n = parseInt(g.id, 10);
				if(!isNaN(n) && (n > id_max)) { id_max = n; }
			}
		}

		return id_max + 1;
	}

	// Data grid - Group page set
	$.WS_Form.prototype.data_grid_group_page_set = function(group, group_index, page_new, object, object_id, meta_key, complete) {

		// Set new page on scratch
		group.page = page_new;

		// Get object data of original field
		var object_data_old = $.WS_Form.this.get_object_data(object, object_id);
		if(object_data_old === false) { $.WS_Form.this.error('error_object_data'); }

		// Get data grid data of original old (Will be false if no existing conditional exists)
		var meta_value_old = $.WS_Form.this.get_object_meta_value(object_data_old, meta_key, false);
		if(
			(meta_value_old !== false) &&
			(typeof meta_value_old.groups !== 'undefined') &&
			(typeof meta_value_old.groups[group_index] !== 'undefined')
		) {

			// Loader on
			$.WS_Form.this.loader_on();

			// Save new page to original field
			meta_value_old.groups[group_index].page = page_new;

			// Build parameters
			var params = {

				form_id: $.WS_Form.this.form_id
			};

			// Object data
			params[object] = object_data_old;
			params[object].history_suppress = 'on';

			// Call AJAX request
			$.WS_Form.this.api_call(object + '/' + object_id + '/put/', 'POST', params, function(response) {

				// Loader off
				$.WS_Form.this.loader_off();
			});
		}

		// Run complete function
		if(typeof complete !== 'undefined') { complete(); }
	}

	// Save rows per page
	$.WS_Form.prototype.data_grid_group_rows_per_page_set = function(meta_value, rows_per_page, object, object_id, meta_key, complete) {

		// Saves rows per page
		meta_value.rows_per_page = rows_per_page;

		// Get object data of original field
		var object_data_old = $.WS_Form.this.get_object_data(object, object_id);
		if(object_data_old === false) { $.WS_Form.this.error('error_object_data'); }

		// Get data grid data of original old
		var meta_value_old = $.WS_Form.this.get_object_meta_value(object_data_old, meta_key, false);
		if(meta_value_old === false) { $.WS_Form.this.error('error_object_meta_value'); }

		// Loader on
		$.WS_Form.this.loader_on();

		// Save new rows_per_page to original field
		meta_value_old.rows_per_page = rows_per_page;

		// Set all group pages to 0
		for(var group_index in meta_value.groups) {

			if(!meta_value.groups.hasOwnProperty(group_index)) { continue; }

			meta_value.groups[group_index].page = 0;
		}
		for(var group_index in meta_value_old.groups) {

			if(!meta_value_old.groups.hasOwnProperty(group_index)) { continue; }

			meta_value_old.groups[group_index].page = 0;
		}

		// Build parameters
		var params = {

			form_id: $.WS_Form.this.form_id
		};

		// Object data
		params[object] = object_data_old;
		params[object].history_suppress = 'on';

		// Run complete function
		if(typeof complete !== 'undefined') { complete(); }

		// Call AJAX request
		$.WS_Form.this.api_call(object + '/' + object_id + '/put/', 'POST', params, function(response) {

			// Loader off
			$.WS_Form.this.loader_off();
		});
	}

	// HTML Editor - Init
	$.WS_Form.prototype.sidebar_html_editor_init = function(obj_sidebar_inner) {

		if(
			(typeof wp !== 'undefined') &&
			(typeof wp.codeEditor !== 'undefined')
		) {

			// Kill existing
			$('.CodeMirror', obj_sidebar_inner).remove();

			// Initialize CodeMirror
			$('.wsf-sidebar-tabs-panel:visible [data-html-editor="true"], [id^=wsf-action] [data-html-editor="true"], .wsf-html-editor [data-html-editor="true"]', obj_sidebar_inner).each(function() {

				var mode = $(this).attr('data-html-editor-mode') ? $(this).attr('data-html-editor-mode') : 'htmlmixed';

				var args = {

					mode: mode
				};

				if(mode === 'javascript') {

					args.lint = {options: {esversion: 2021}};
				}

				var code_editor_settings = wp.codeEditor.defaultSettings ? _.clone( wp.codeEditor.defaultSettings ) : {};
				code_editor_settings.codemirror = _.extend({}, code_editor_settings.codemirror, args);

				wp.codeEditor.initialize($(this).attr('id'), code_editor_settings);
			});

			$('.CodeMirror').each(function() {

				var code_editor = $(this)[0].CodeMirror;
				code_editor.on('keyup', function (cm) {

					var code_editor_value = cm.getValue();
					var code_editor_textarea = cm.getTextArea();
					$(code_editor_textarea).val(code_editor_value).trigger('input');
				});
			});

		} else {

			// Initialize textarea (CodeMirror not supported)
			$(document).on('keydown input', '[data-html-editor="true"]', function(e) {

				var keyCode = e.keyCode || e.which;

				if(keyCode === 9) {

					e.preventDefault();

					var start = this.selectionStart;
					var end = this.selectionEnd;

					$(this).val($(this).val().substring(0, start) + "\t" + $(this).val().substring(end));
					this.selectionStart = this.selectionEnd = start + 1;
				}
			});
		}
	}

	// Action - Render from data
	$.WS_Form.prototype.action_render_from_data = function() {

		// Validate action_data
		try {

			this.action = JSON.parse(this.action_data[1]);

		} catch(e) {

			this.action = this.action_new();
		}

		// Render
		this.action_render();
	}

	// Action - Blank
	$.WS_Form.prototype.action_new = function() {

		// Build a new action
		var action = {

			id: '',
			meta: {},
			events: []
		};

		return action;
	}

	// Action - Render
	$.WS_Form.prototype.action_render = function() {

		var action_obj = $('#wsf-action-tr > td > div');

		var action_id = this.action.id;

		// Ensure action is still installed
		if(typeof $.WS_Form.actions[action_id] === 'undefined') { this.action = this.action_new(); action_id = ''; }

		// Build action global fields
		var action_header_html = '<fieldset class="wsf-fieldset wsf-fieldset-header" data-action-header="true" data-object="action" data-id="' + this.esc_attr(action_id) + '">';

		// Type of action
		action_header_html += '<div class="wsf-field-wrapper"><label class="wsf-label">' + this.language('data_grid_action_action') + '</label>';
		action_header_html += '<select data-meta-key="action_id" class="wsf-field">';
		action_header_html += '<option value="">' + this.language('options_select') + '</option>';

		// Get actions that can only be fired once and are already included
		var action_single_use_exhausted_array = [];
		var action_meta = this.get_object_meta_value(this.object_data_scratch, 'action');
		var actions = action_meta.groups[0].rows;
		for(var action_index in actions) {

			if(!actions.hasOwnProperty(action_index)) { continue; }

			// Get action
			try {

				var action_single = JSON.parse(actions[action_index].data[1]);

			} catch(e) {

				continue;
			}

			// Get action_id
			if(typeof action_single.id === 'undefined') { continue; }
			var action_single_id = action_single.id;

			// Get multiple value
			if(typeof $.WS_Form.actions[action_single_id] === 'undefined') { continue }
			if(typeof $.WS_Form.actions[action_single_id].multiple === 'undefined') { continue }

			// If action can only be run once, hide it from the actions pull down
			if(!$.WS_Form.actions[action_single_id].multiple) { action_single_use_exhausted_array.push(action_single_id); }
		}

		// Sort actions by label_action
		var actions_sorted = [];
		for (var action_sorted_id in $.WS_Form.actions) { actions_sorted.push({id: action_sorted_id, action: $.WS_Form.actions[action_sorted_id]}); }
		actions_sorted.sort(function (a, b) { return (a.action.label_action.toLowerCase() < b.action.label_action.toLowerCase()) ? -1 : 1; } );

		for(var action_sorted_index in actions_sorted) {

			if(!actions_sorted.hasOwnProperty(action_sorted_index)) { continue; }

			var action_single = actions_sorted[action_sorted_index];

			var action_single_id = action_single.id;

			// Skip one time use actions that have already be used
			if((action_single_use_exhausted_array.indexOf(action_single_id) !== -1) && (action_single_id != action_id)) { continue; }

			var action_single_label = action_single.action.label_action;

			action_header_html += '<option value="' + this.esc_attr(action_single_id) + '"' + ((action_single_id == action_id) ? ' selected' : '') + '>' + this.esc_html(action_single_label) + '</option>';
		}

		for(var actions_index in $.WS_Form.settings_form.sidebars.action.actions_pro) {

			if(!$.WS_Form.settings_form.sidebars.action.actions_pro.hasOwnProperty(actions_index)) { continue; }

			var action_pro = $.WS_Form.settings_form.sidebars.action.actions_pro[actions_index];

			action_header_html += '<option value="" disabled>' + this.esc_html(action_pro) + '</option>';
		}

		action_header_html += '</select>';
		action_header_html += '</div>';

		action_header_html += '<div class="wsf-field-wrapper">';

		if(action_id != '') {

			action_header_html += '<label class="wsf-label">' + this.language('data_grid_action_event') + '</label>';

			// When to fire action?
			var action_events = $.WS_Form.settings_form.sidebars.action.events;
			for(var action_event_key in action_events) {

				if(!action_events.hasOwnProperty(action_event_key)) { continue; }

				var action_event = action_events[action_event_key];
				var action_selected = ($.WS_Form.this.action.events.indexOf(action_event_key) != -1);

				action_header_html += '<div><input class="wsf-field" type="checkbox" id="wsf_action_event_' + this.esc_attr(action_event_key) + '" name="wsf_action_event[]"' + (action_selected ? ' checked' : '') + ' /><label class="wsf-label" for="wsf_action_event_' + this.esc_attr(action_event_key) + '">' + this.esc_html(action_event.label) + '</label></div>';
			}
		}

		action_header_html += '</div>';

		action_header_html += '</fieldset>';

		action_obj.html(action_header_html);

		// Get sidebar HTML and Inits
		if(action_id != '') {

			// Clear sidebar caches
			this.sidebar_cache_clear(action_obj);

			var sidebar_html_return = this.sidebar_html('action', action_id, this.action, $.WS_Form.actions[action_id], false, true, true, false, false);

			// Add action HTML to object
			action_obj.append(sidebar_html_return.html);

			// Initialize action
			this.sidebar_inits(sidebar_html_return.inits, action_obj, action_obj, this.action);
		}

		// Action change event
		$('[data-meta-key="action_id"]', action_obj).on('change', function() {

			var action_id = $(this).val();

			// Get action label object
			var action_label = $('[data-column="0"]', $(this).closest('tr').prev());

			// Set action variables
			$.WS_Form.this.action_save(true);

			// Render sidebar
			$.WS_Form.this.action_render();

			// Set checkboxes and label
			if(action_id != '') {

				// Set default events
				var action = $.WS_Form.actions[action_id];
				if(typeof action.events !== 'undefined') {

					for(var action_event_index in action.events) {

						if(!action.events.hasOwnProperty(action_event_index)) { continue; }

						var action_event = action.events[action_event_index];

						$('#wsf_action_event_' + action_event).prop('checked', true);
					}
				}

				// Set action label
				if(action_label.val() === $.WS_Form.this.language('action_label_default')) {

					action_label.val(action.label_action);
				}

			} else {

				// Set action label
				var default_label = $.WS_Form.this.language('action_label_default');
				action_label.val(default_label);
			}

			// Trigger save of label
			action_label.trigger('input');

			// Set action variables
			$.WS_Form.this.action_save(true);
		});

		// Reload on change
		$('[data-change="reload"]', action_obj).on('change', function() {

			// Set action variables
			$.WS_Form.this.action_save();

			// Render sidebar
			$.WS_Form.this.action_render();
		});

		action_obj.show();
	}

	// Action API method events
	$.WS_Form.prototype.api_reload_init = function(obj, success_callback, error_callback, sidebar) {

		$('[data-action="wsf-api-reload"]', obj).on('click', function() {

			// Lock sidebar
			$.WS_Form.this.sidebar_lock();

			var api_reload_obj = $(this);

			// Start reloader spinning
			api_reload_obj.addClass('wsf-api-method-calling');

			// If this reload button is in a sidebar, save the sidebar to scratch before calling the API request
			if(sidebar) {

				// Get meta key data
				var meta_key = $('[data-meta-key="' + $.WS_Form.this.esc_selector(api_reload_obj.attr('data-meta-key-for')) + '"]');
				var object = meta_key.attr('data-object');
				var object_id = meta_key.attr('data-object-id');
				var object_data = $.WS_Form.this.get_object_data(object, object_id, true);

				// Save sidebar
				for(var key in $.WS_Form.this.object_meta_cache) {

					if(!$.WS_Form.this.object_meta_cache.hasOwnProperty(key)) { continue; }

					// Get meta_key
					var meta_key = $.WS_Form.this.object_meta_cache[key].meta_key;

					// Update object data
					$.WS_Form.this.object_data_update_by_meta_key(object, object_data, meta_key);
				}
			}

			// Get action ID and method
			var reload_action_id = api_reload_obj.attr('data-action-id');
			if(reload_action_id == undefined) {

				var reload_action_id_meta_key = api_reload_obj.attr('data-action-id-meta-key');
				if(reload_action_id_meta_key != undefined) {

					reload_action_id = $('[data-meta-key="' + $.WS_Form.this.esc_selector(reload_action_id_meta_key) + '"]', $('#wsf-sidebars')).val();
				}
			}
			var reload_method = api_reload_obj.attr('data-method');

			// Get list ID
			var reload_list_id_meta_key = api_reload_obj.attr('data-list-id-meta-key');
			var reload_list_id = (reload_list_id_meta_key != undefined) ? $('[data-meta-key="' + $.WS_Form.this.esc_selector(reload_list_id_meta_key) + '"]', $('#wsf-sidebars')).val() : false;

			// Get list sub ID
			var reload_list_sub_id_meta_key = api_reload_obj.attr('data-list-sub-id-meta-key');
			var reload_list_sub_id = (reload_list_sub_id_meta_key != undefined) ? $('[data-meta-key="' + $.WS_Form.this.esc_selector(reload_list_sub_id_meta_key) + '"]', $('#wsf-sidebars')).val() : false;

			// Get API call path
			var api_call_path = $.WS_Form.this.action_api_method_path(reload_action_id, reload_method, reload_list_id, reload_list_sub_id);

			$.WS_Form.this.options_action_cache_clear(api_call_path);

			// Make API call
			$.WS_Form.this.api_call(api_call_path, 'GET', false, function() {

				api_reload_obj.removeClass('wsf-api-method-calling');
				success_callback(api_reload_obj, reload_action_id, reload_method);

			}, function(data) {

				if(data.error) { $.WS_Form.this.error('error_api_reload', data.error_message); }
				api_reload_obj.removeClass('wsf-api-method-calling');

			}, true);	// Bypass loader
		});
	}

	// Clear options_action_cache
	$.WS_Form.prototype.options_action_cache_clear = function(api_call_path) {

		if(api_call_path === false) { return false; }

		if(api_call_path.endsWith('/fetch/')) {

			api_call_path = api_call_path.substring(0, api_call_path.length - 6);
		}

		$.WS_Form.this.options_action_cache[api_call_path] = undefined;
	}

	// Get API call path
	$.WS_Form.prototype.action_api_method_path = function(action_id, method, list_id, list_sub_id) {

		// Check values
		if((typeof action_id === 'undefined') || (action_id == '') || (action_id === null)) { return false; }
		if((typeof method === 'undefined') || (method == '') || (method === null)) { return false; }
		if((typeof list_id === 'undefined') || (list_id == '') || (list_id === null)) { list_id = false; }
		if((typeof list_sub_id === 'undefined') || (list_sub_id == '') || (list_sub_id === null)) { list_sub_id = false; }

		// Build API path and params
		var api_call_path = 'action/' + action_id + '/';

		// Process API method
		switch(method) {

			case 'lists' :

				api_call_path += 'lists/';
				break;

			case 'lists_fetch' :

				api_call_path += 'lists/fetch/';
				break;

			case 'list' :

				if(list_id === false) { return false; }
				api_call_path += 'list/' + encodeURIComponent(list_id) + '/';
				break;

			case 'list_fetch' :

				if(list_id === false) { return false; }
				api_call_path += 'list/' + encodeURIComponent(list_id) + '/fetch/';
				break;

			case 'list_subs' :

				if(list_id === false) { return false; }
				api_call_path += 'list/' + encodeURIComponent(list_id) + '/subs/';
				break;

			case 'list_subs_fetch' :

				if(list_id === false) { return false; }
				api_call_path += 'list/' + encodeURIComponent(list_id) + '/subs/fetch/';
				break;

			case 'list_fields' :

				if(list_id === false) { return false; }
				if(list_sub_id === false) {

					api_call_path += 'list/' + encodeURIComponent(list_id) + '/fields/';

				} else {

					api_call_path += 'list/' + encodeURIComponent(list_id) + '/subs/' + encodeURIComponent(list_sub_id) + '/fields/';
				}
				break;

			case 'list_fields_fetch' :

				if(list_id === false) { return false; }
				if(list_sub_id === false) {

					api_call_path += 'list/' + encodeURIComponent(list_id) + '/fields/fetch/';

				} else {

					api_call_path += 'list/' + encodeURIComponent(list_id) + '/subs/' + encodeURIComponent(list_sub_id) + '/fields/fetch/';
				}
				break;

			default :

				api_call_path += method + '/';
		}

		return api_call_path;
	}

	// Set the action array variables
	$.WS_Form.prototype.action_save = function(build_meta) {

		if(typeof build_meta === 'undefined') { build_meta = false; }

		// Check if sidebar is locked
		if(this.sidebar_lock_count) { return false; }

		if(this.action === false) { return false; }
		if(!$('#wsf-action-tr').length) { return false; }

		this.action.id = $('[data-meta-key="action_id"]').val();
		this.action.events = [];
		this.action.meta = {};

		if(this.action.id != '') {

			// Set meta_values
			var meta_data = this.build_meta_data($.WS_Form.actions[this.action.id], $.WS_Form.meta_keys);
			for(var meta_key in meta_data) {

				if(!meta_data.hasOwnProperty(meta_key)) { continue; }

				// Ensure meta key is configured
				if(typeof $.WS_Form.meta_keys[meta_key] === 'undefined') { continue; }

				if(build_meta) {

					var meta_value = meta_data[meta_key];
					this.action.meta[meta_key] = meta_value;

				} else {

					this.object_data_update_by_meta_key('action', this.action, meta_key);
				}
			}

			// Set events
			var action_events = $.WS_Form.settings_form.sidebars.action.events;
			for(var action_event_key in action_events) {

				if(!action_events.hasOwnProperty(action_event_key)) { continue; }

				var action_event_selector = '#wsf_action_event_' + action_event_key;
				if($(action_event_selector).is(':checked')) {

					this.action.events.push(action_event_key);
				}
			}
		}

		// Write to row data
		this.action_data[1] = JSON.stringify(this.action);
	}

	// Build meta data for an object
	$.WS_Form.prototype.build_meta_data = function(meta_data, meta_keys, return_array) {

		if(typeof return_array == 'undefined') { return_array = []; }

		for(var key in meta_data) {

			if(!meta_data.hasOwnProperty(key)) { continue; }

			var value = meta_data[key];

			if(typeof value === 'object') {

				if(key === 'meta_keys') {

					for(var meta_key_index in value) {

						if(!value.hasOwnProperty(meta_key_index)) { continue; }

						var meta_key = value[meta_key_index];

						// Skip unknown meta_keys
						if(typeof meta_keys[meta_key] === 'undefined') { continue; }

						// Skip dummy entries
						if((typeof meta_keys[meta_key].dummy !== 'undefined' && meta_keys[meta_key].dummy)) { continue; }

						// Get default meta value
						if(typeof meta_keys[meta_key].default !== 'undefined') {

							var meta_value = meta_keys[meta_key].default;

						} else {

							var meta_value = '';
						}

						// Handle boolean values
						meta_value = (typeof meta_value === 'boolean') ? (meta_value ? 'on' : '') : meta_value;

						// Handle key changes
						if(typeof meta_keys[meta_key].key !== 'undefined') {

							meta_key = meta_keys[meta_key].key;
						}

						// Add to return array
						return_array[meta_key] = meta_value;
					}

				} else {

					// Follow
					return_array = this.build_meta_data(value, meta_keys, return_array);
				}
			}
		}

		return return_array;
	}

	// Sidebar - Title
	$.WS_Form.prototype.sidebar_title = function(sidebar_icon, sidebar_label, sidebar_compatibility_html, sidebar_kb_html, sidebar_field_id_html, sidebar_expand, sidebar_logo_html, sidebar_resize, sidebar_type_html) {

		if(typeof sidebar_compatibility_html === 'undefined') { sidebar_compatibility_html = ''; }
		if(typeof sidebar_kb_html === 'undefined') { sidebar_kb_html = ''; }
		if(typeof sidebar_field_id_html === 'undefined') { sidebar_field_id_html = ''; }
		if(typeof sidebar_expand === 'undefined') { sidebar_expand = false; }
		if(typeof sidebar_logo_html === 'undefined') { sidebar_logo_html = ''; }
		if(typeof sidebar_type_html === 'undefined') { sidebar_type_html = ''; }
		// Resize handle lives on #wsf-sidebars for the layout-editor rail
		if(typeof sidebar_resize === 'undefined') { sidebar_resize = !$('#wsf-sidebars').hasClass('wsf-sidebars-rail'); }

		// Expand / Contract — layout-editor rail uses primary-nav trailing controls instead
		if($('#wsf-sidebars').hasClass('wsf-sidebars-rail')) {

			sidebar_expand = false;
		}

		// Expand / Contract
		if(sidebar_expand) {

			var expand_contract = '<div data-action="wsf-sidebar-expand"' + this.esc_attr_tooltip(this.language('sidebar_expand'), 'bottom-right') + '>' + this.svg('expand') + '</div>';
			expand_contract += '<div data-action="wsf-sidebar-contract"' + this.esc_attr_tooltip(this.language('sidebar_contract'), 'bottom-right') + '>' + this.svg('contract') + '</div>';

		} else {

			var expand_contract = '';
		}

		var sidebar_resize_html = sidebar_resize ? '<div class="wsf-sidebar-resize"></div>' : '';

		var sidebar_heading_html = (sidebar_type_html !== '') ? sidebar_type_html : ('<div class="wsf-sidebar-icon">' + sidebar_icon + '</div><h2>' + this.esc_html(sidebar_label) + '</h2>');

		return sidebar_resize_html + '<div class="wsf-sidebar-header">' + sidebar_heading_html + sidebar_field_id_html + sidebar_compatibility_html + sidebar_kb_html + expand_contract + sidebar_logo_html + '</div>';
	}

	// Licensed targets for the current field type, alphabetical by label
	$.WS_Form.prototype.field_type_targets = function(field_type) {

		var targets = [];
		var map = $.WS_Form.field_type_transform;

		if(!field_type || typeof map === 'undefined' || typeof map[field_type] === 'undefined') { return targets; }

		for(var target_index in map[field_type]) {

			if(!map[field_type].hasOwnProperty(target_index)) { continue; }

			var target = map[field_type][target_index];
			var target_config = $.WS_Form.field_type_cache[target];

			if(typeof target_config === 'undefined' || target_config.pro_required) { continue; }

			targets.push(target);
		}

		targets.sort(function(a, b) {

			var label_a = ($.WS_Form.field_type_cache[a] && $.WS_Form.field_type_cache[a].label) ? $.WS_Form.field_type_cache[a].label : a;
			var label_b = ($.WS_Form.field_type_cache[b] && $.WS_Form.field_type_cache[b].label) ? $.WS_Form.field_type_cache[b].label : b;

			return label_a.localeCompare(label_b);
		});

		return targets;
	}

	$.WS_Form.prototype.field_type_button_html = function(field_id, field_type, field_type_config, targets) {

		var current_icon = (typeof field_type_config.icon !== 'undefined') ? field_type_config.icon : '';
		var current_label = (typeof field_type_config.label !== 'undefined') ? field_type_config.label : field_type;
		var button_label = this.language('field_type_change_label', current_label, false);
		var menu_id = 'wsf-field-type-menu-' + field_id;
		var heading_id = 'wsf-field-type-menu-heading-' + field_id;
		var chevron = '<svg class="wsf-field-type-chevron" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 8" aria-hidden="true" focusable="false"><path d="M1 1.2 6 6.8 11 1.2z"></path></svg>';
		var html = '<div class="wsf-field-type-change" data-field-id="' + this.esc_attr(field_id) + '">';

		html += '<button type="button" class="wsf-field-type-change-button" aria-haspopup="menu" aria-expanded="false" aria-controls="' + this.esc_attr(menu_id) + '" aria-label="' + this.esc_attr(button_label) + '">';
		html += '<span class="wsf-field-type-change-icon" aria-hidden="true">' + current_icon + '</span>';
		html += '<span class="wsf-field-type-change-label">' + this.esc_html(current_label) + '</span>';
		html += chevron;
		html += '</button>';
		html += '<div class="wsf-field-type-menu" id="' + this.esc_attr(menu_id) + '" role="menu" aria-labelledby="' + this.esc_attr(heading_id) + '" hidden>';
		html += '<div class="wsf-field-type-menu-heading" id="' + this.esc_attr(heading_id) + '" role="presentation">' + this.language('field_type_change_to') + '</div>';

		for(var target_index in targets) {

			if(!targets.hasOwnProperty(target_index)) { continue; }

			var target = targets[target_index];
			var target_config = $.WS_Form.field_type_cache[target];
			var target_icon = (typeof target_config.icon !== 'undefined') ? target_config.icon : '';
			var target_label = (typeof target_config.label !== 'undefined') ? target_config.label : target;

			html += '<button type="button" class="wsf-field-type-menu-item" role="menuitem" tabindex="-1" data-field-type="' + this.esc_attr(target) + '">';
			html += '<span class="wsf-field-type-change-icon" aria-hidden="true">' + target_icon + '</span>';
			html += '<span class="wsf-field-type-change-label">' + this.esc_html(target_label) + '</span>';
			html += '</button>';
		}

		html += '</div></div>';

		return html;
	}

	$.WS_Form.prototype.field_type_menu_init = function(obj_outer) {

		var ws_this = this;

		$('.wsf-field-type-change-button', obj_outer).on('click', function(e) {

			e.preventDefault();
			e.stopPropagation();

			var wrapper = $(this).closest('.wsf-field-type-change');

			ws_this.field_type_menu_toggle(wrapper);

			if(wrapper.hasClass('wsf-field-type-change-open')) {

				ws_this.field_type_menu_focus(wrapper, 0);
			}
		});

		$('.wsf-field-type-change', obj_outer).on('keydown', function(e) {

			ws_this.field_type_menu_keydown($(this), e);
		});

		$('.wsf-field-type-change', obj_outer).on('focusout', function(e) {

			var wrapper = $(this);

			if(!wrapper.hasClass('wsf-field-type-change-open')) { return; }

			if(e.relatedTarget && wrapper[0].contains(e.relatedTarget)) { return; }

			ws_this.field_type_menu_close(false);
		});

		$('.wsf-field-type-menu-item[data-field-type]', obj_outer).on('click', function(e) {

			e.preventDefault();

			var type_to = $(this).attr('data-field-type');
			var field_id = $(this).closest('.wsf-field-type-change').attr('data-field-id');

			ws_this.field_type_menu_close(false);
			ws_this.field_type_change(field_id, type_to);
		});
	}

	$.WS_Form.prototype.field_type_menu_keydown = function(wrapper, e) {

		var key = e.key;
		var open = wrapper.hasClass('wsf-field-type-change-open');
		var items = $('button.wsf-field-type-menu-item', wrapper);

		if(!items.length) { return; }

		if(key === 'ArrowDown' || key === 'ArrowUp' || key === 'Home' || key === 'End') {

			e.preventDefault();

			var index = items.index(document.activeElement);
			var next = 0;

			if(!open) {

				this.field_type_menu_toggle(wrapper);
				next = (key === 'ArrowUp' || key === 'End') ? (items.length - 1) : 0;

			} else if(key === 'Home') {

				next = 0;

			} else if(key === 'End') {

				next = items.length - 1;

			} else if(key === 'ArrowDown') {

				next = (index < 0) ? 0 : ((index + 1) % items.length);

			} else if(index <= 0) {

				next = items.length - 1;

			} else {

				next = index - 1;
			}

			this.field_type_menu_focus(wrapper, next);
			return;
		}

		if(!open || e.ctrlKey || e.metaKey || e.altKey || key.length !== 1) { return; }

		var query = key.toLowerCase();
		var start = items.index(document.activeElement);
		var count = items.length;

		for(var step = 1; step <= count; step++) {

			var item_index = (start + step) % count;
			var label = items.eq(item_index).text().trim().toLowerCase();

			if(label.indexOf(query) === 0) {

				e.preventDefault();
				this.field_type_menu_focus(wrapper, item_index);
				return;
			}
		}
	}

	$.WS_Form.prototype.field_type_menu_focus = function(wrapper, index) {

		var items = $('button.wsf-field-type-menu-item', wrapper);

		if(!items.length) { return; }

		if(index < 0) { index = items.length - 1; }
		if(index >= items.length) { index = 0; }

		items.eq(index).trigger('focus');
	}

	$.WS_Form.prototype.field_type_menu_toggle = function(wrapper) {

		if(wrapper.hasClass('wsf-field-type-change-open')) {

			this.field_type_menu_close();
			return;
		}

		this.field_type_menu_close();
		wrapper.addClass('wsf-field-type-change-open');
		$('.wsf-field-type-menu', wrapper).prop('hidden', false);
		$('.wsf-field-type-change-button', wrapper).attr('aria-expanded', 'true');
		this.field_type_menu_open = true;

		var ws_this = this;

		$(document).on('mousedown.wsf-field-type', function(e) {

			if($(e.target).closest('.wsf-field-type-change').length) { return; }

			ws_this.field_type_menu_close();
		});
	}

	$.WS_Form.prototype.field_type_menu_close = function(restore_focus) {

		var button = $('.wsf-field-type-change-open .wsf-field-type-change-button');

		$('.wsf-field-type-change-open').removeClass('wsf-field-type-change-open');
		$('.wsf-field-type-menu').prop('hidden', true);
		$('.wsf-field-type-change-button').attr('aria-expanded', 'false');
		this.field_type_menu_open = false;
		$(document).off('mousedown.wsf-field-type');

		if(restore_focus && button.length) {

			button.trigger('focus');
		}
	}

	$.WS_Form.prototype.field_type_change = function(field_id, type_to) {

		var ws_this = this;
		var obj = $('li.wsf-field-wrapper[data-id="' + this.esc_selector(field_id) + '"]');
		var type_config = $.WS_Form.field_type_cache[type_to];
		var label = (typeof type_config !== 'undefined' && typeof type_config.label !== 'undefined') ? type_config.label : type_to;

		this.confirm_modal(this.language('field_type_change_confirm', label, false), function() {

			// Persist sidebar edits, then reopen the field so the new type is shown
			var close = function() {

				ws_this.field_type_menu_close();

				if(obj.length) {

					ws_this.object_cancel(obj);
					ws_this.object_edit(obj);

				} else {

					ws_this.sidebar_reset();
				}

				ws_this.loader_off();
			};

			var run = function() {

				ws_this.loader_on();
				ws_this.api_call('field/' + field_id + '/type/', 'POST', { type: type_to }, close);
			};

			if(obj.length && ws_this.object_data_scratch) {

				ws_this.object_save(obj, true, run);

			} else {

				run();
			}
		}, {

			title: this.language('field_type_change_confirm_title', false, false),
			confirm_label: this.language('field_type_change_button', false, false)
		});
	}

	// Sidebar - Is primary nav panel
	$.WS_Form.prototype.sidebar_is_primary = function(id) {

		var sidebar_config = (typeof $.WS_Form.settings_form.sidebars[id] !== 'undefined') ? $.WS_Form.settings_form.sidebars[id] : false;
		if(!sidebar_config) { return false; }

		return (typeof sidebar_config.nav !== 'undefined') ? sidebar_config.nav : false;
	}

	// Sidebar - Open
	$.WS_Form.prototype.sidebar_open = function(id) {

		// Close the current side bar if it is different from the id being opened
		var sidebar_current = $('#wsf-sidebars').attr('data-current');

		// Reset sidebar resize
		this.sidebar_resize_reset();

		if((typeof sidebar_current !== 'undefined') && (sidebar_current != id)) {

			// Different sidebar requested
			var meta_key_close_function = 'sidebar_' + sidebar_current + '_close';
			if(typeof window[meta_key_close_function] === 'function') {

				window[meta_key_close_function]($.WS_Form.this);
			}

			// Close current sidebar
			this.sidebar_close(sidebar_current);

		}

		// Keep primary tabs visible on the rail (including while editing field/section/support)
		$('#wsf-sidebars')
			.addClass('wsf-sidebar-primary-active wsf-sidebars-open')
			.removeClass('wsf-sidebars-closed');

		var is_primary = this.sidebar_is_primary(id);

		// Update primary nav + header action active state
		$('[data-action-sidebar]').removeClass('wsf-editing wsf-sidebar-primary-nav-item-active');
		$('[data-action-sidebar="' + this.esc_selector(id) + '"]').addClass('wsf-editing');
		if(is_primary) {

			$('.wsf-sidebar-primary-nav [data-action-sidebar="' + this.esc_selector(id) + '"]').addClass('wsf-sidebar-primary-nav-item-active');
		}

		// Slide primary tab indicator
		this.sidebar_tab_indicator_primary_update();

		// Select secondary tab while panel is still hidden (avoids flash on open)
		var $sidebar = $('#wsf-sidebar-' + id);
		if(ws_form_settings.sidebar_tab_key !== false) {

			$('[data-wsf-tab-key="' + this.esc_selector(ws_form_settings.sidebar_tab_key) + '"]', $sidebar).trigger('click');
			ws_form_settings.sidebar_tab_key = false;

		} else if(
			(id === 'toolbox') &&
			$sidebar.hasClass('ui-tabs') &&
			(sidebar_current !== id)
		) {

			// Build keeps its panel mounted — reset to Fields when opening from another panel
			// (not on re-open / history preview while already on Build)
			$sidebar.tabs('option', 'active', 0);
		}

		// Sidebar - Open
		$sidebar.removeClass('wsf-sidebar-closed').addClass('wsf-sidebar-open');

		// Set current side bar open
		$('#wsf-sidebars').attr('data-current', id);

		// Position secondary tab indicator for the newly visible panel
		this.sidebar_tab_indicator_secondary_update($('#wsf-sidebar-' + id));

		// Init visual / HTML editors after the panel is visible (:visible required)
		var obj_inner = $('.wsf-sidebar-inner', $sidebar);
		if(obj_inner.length) {

			this.sidebar_tinymce_init(obj_inner);
			this.sidebar_html_editor_init(obj_inner);
		}

		// Reset scrolling
		$('.wsf-sidebar-inner').scrollTop(0);

		// Lock background scroll on mobile / tablet full-bleed sidebars
		if(!window.matchMedia('(min-width: ' + this.mobile_min_width + ')').matches) {

			$('html').css({'overflow':'hidden'});
			$('body').css({'overflow':'hidden','-webkit-overflow-scrolling':'touch'});
		}

		// Close variable helper
		this.variable_helper_modal_close();
	}

	// Sidebar - Close
	$.WS_Form.prototype.sidebar_close = function(id) {

		// Remove editing class from button
		$('[data-action-sidebar="' + this.esc_selector(id) + '"]').removeClass('wsf-editing wsf-sidebar-primary-nav-item-active').trigger('blur');

		// Sidebar - Close all
		$('.wsf-sidebar').addClass('wsf-sidebar-closed').removeClass('wsf-sidebar-open');

		// Remove sidebar attribute
		$('#wsf-sidebars').removeAttr('data-current').removeClass('wsf-sidebar-primary-active wsf-sidebars-open').addClass('wsf-sidebars-closed');

		// Unlock background scroll on mobile / tablet
		if(!window.matchMedia('(min-width: ' + this.mobile_min_width + ')').matches) {

			$('html').css({'overflow':''});
			$('body').css({'overflow':'','-webkit-overflow-scrolling':''});
		}

		// Close variable helper
		this.variable_helper_modal_close();
	}

	// Sidebar - Reset
	$.WS_Form.prototype.sidebar_reset = function() {

		// Desktop: reopen default panel; mobile: close full-bleed rail
		if(window.matchMedia('(min-width: ' + $.WS_Form.this.mobile_min_width + ')').matches) {

			// Get initial sidebar to open
			var id = ws_form_settings.sidebar_reset_id;
			ws_form_settings.sidebar_reset_id = 'toolbox';

			// Open sidebar
			var meta_key_open_function = 'sidebar_' + id + '_open';
			if(typeof window[meta_key_open_function] === 'function') {

				// Get dom objects
				var obj_outer = $('#wsf-sidebar-' + id);
				var obj_inner = $('.wsf-sidebar-inner', obj_outer);

				window[meta_key_open_function](this, null, null);

			} else {

				// Open
				this.sidebar_open(id);
			}

		} else {

			// Mobile
			var sidebar_current = $('#wsf-sidebars').attr('data-current');
			this.sidebar_close(sidebar_current);
		}
	}

	// Sidebar - Reset - Mobile
	$.WS_Form.prototype.sidebar_reset_mobile = function() {

		// Close if at mobile breakpoint
		if(!window.matchMedia('(min-width: ' + $.WS_Form.this.mobile_min_width + ')').matches) {

			// Mobile
			var sidebar_current = $('#wsf-sidebars').attr('data-current');
			this.sidebar_close(sidebar_current);
		}
	}

	// Sidebars - Render
	$.WS_Form.prototype.sidebars_render = function() {

		var sidebars = $.WS_Form.settings_form.sidebars;

		// Persistent rail chrome
		$('#wsf-sidebars').addClass('wsf-sidebars-rail');

		// Primary tabs (Build | Conditions | Actions | Settings)
		this.sidebar_primary_nav_render();

		// Resize handle for entire rail (absolute positioned)
		$('#wsf-sidebars').prepend('<div class="wsf-sidebar-resize"></div>');

		for(var sidebar_key in sidebars) {

			if(!sidebars.hasOwnProperty(sidebar_key)) { continue; }

			this.sidebar_render(sidebar_key);
		}

		// Single delegated click handler for primary tabs
		this.sidebar_nav_click_init();

		this.sidebar_expand_contract_init();

		this.sidebar_resize_init();
	}

	// Sidebar - Primary nav - Render
	$.WS_Form.prototype.sidebar_primary_nav_render = function() {

		var sidebars = $.WS_Form.settings_form.sidebars;
		var nav_html = '';

		// Build | Conditions | Actions | Settings | Support
		var primary_order = ['toolbox', 'conditional', 'action', 'form', 'support'];
		var rendered = {};

		for(var i = 0; i < primary_order.length; i++) {

			var sidebar_key = primary_order[i];
			if(typeof sidebars[sidebar_key] === 'undefined') { continue; }

			var sidebar_config = sidebars[sidebar_key];
			var sidebar_nav = (typeof sidebar_config.nav !== 'undefined') ? sidebar_config.nav : false;
			if(!sidebar_nav) { continue; }

			rendered[sidebar_key] = true;
			nav_html += this.sidebar_primary_nav_item_html(sidebar_key, sidebar_config);
		}

		// Any other nav sidebars (add-ons etc.)
		for(var sidebar_key in sidebars) {

			if(!sidebars.hasOwnProperty(sidebar_key)) { continue; }
			if(rendered[sidebar_key]) { continue; }

			var sidebar_config = sidebars[sidebar_key];
			var sidebar_nav = (typeof sidebar_config.nav !== 'undefined') ? sidebar_config.nav : false;
			if(!sidebar_nav) { continue; }

			nav_html += this.sidebar_primary_nav_item_html(sidebar_key, sidebar_config);
		}

		if(nav_html === '') { return; }

		// Rail expand / contract (trailing — constant across all panels)
		// Tooltip left of icon (RTL flips to right)
		nav_html += '<button type="button" class="wsf-sidebar-primary-nav-expand" data-action="wsf-sidebar-expand"' + this.esc_attr_tooltip(this.language('sidebar_expand'), 'left') + ' aria-label="' + this.esc_attr(this.language('sidebar_expand')) + '">' + this.svg('expand') + '</button>';
		nav_html += '<button type="button" class="wsf-sidebar-primary-nav-contract" data-action="wsf-sidebar-contract"' + this.esc_attr_tooltip(this.language('sidebar_contract'), 'left') + ' aria-label="' + this.esc_attr(this.language('sidebar_contract')) + '">' + this.svg('contract') + '</button>';

		// Mobile close (shown in full-bleed rail)
		nav_html += '<button type="button" class="wsf-sidebar-primary-nav-close" data-action="wsf-sidebar-close"' + this.esc_attr_tooltip(this.language('close'), 'left') + ' aria-label="' + this.esc_attr(this.language('close')) + '">' + this.svg('delete') + '</button>';

		$('#wsf-sidebars').prepend('<nav class="wsf-sidebar-primary-nav" aria-label="' + this.esc_attr('Sidebar') + '">' + nav_html + '</nav>');
		this.sidebar_primary_nav_icons_sync();
	}

	// Sidebar - Primary nav - Item HTML
	$.WS_Form.prototype.sidebar_primary_nav_item_html = function(sidebar_key, sidebar_config) {

		var sidebar_label = (typeof sidebar_config.label !== 'undefined') ? sidebar_config.label : sidebar_key;
		var sidebar_icon = (typeof sidebar_config.icon !== 'undefined') ? sidebar_config.icon : false;
		var sidebar_url = (typeof sidebar_config.url !== 'undefined') ? sidebar_config.url : false;
		var sidebar_pro_required = (typeof sidebar_config.pro_required !== 'undefined') ? sidebar_config.pro_required : false;
		var icon_html = sidebar_icon ? this.svg(sidebar_icon) : '';
		var label_html = icon_html + '<span class="wsf-sidebar-primary-nav-item-label">' + this.esc_html(sidebar_label) + '</span>';

		if(sidebar_url) {

			return '<a href="' + this.esc_url(this.get_plugin_website_url(sidebar_url, 'nav')) + '" target="_blank" data-action-sidebar="' + this.esc_attr(sidebar_key) + '" class="wsf-sidebar-primary-nav-item wsf-pro-required">' + label_html + '</a>';
		}

		return '<a href="#" data-action-sidebar="' + this.esc_attr(sidebar_key) + '" class="wsf-sidebar-primary-nav-item' + (sidebar_pro_required ? ' wsf-pro-required' : '') + '">' + label_html + '</a>';
	}

	// Sidebar - Primary nav - Show icons when rail is wide enough (min + 5 × 16px + padding)
	$.WS_Form.prototype.sidebar_primary_nav_icons_sync = function() {

		var $sidebars = $('#wsf-sidebars');
		if(!$sidebars.hasClass('wsf-sidebars-rail')) { return; }

		var width_min = parseInt(ws_form_settings.sidebar_width_min, 10);
		if(isNaN(width_min) || (width_min <= 0)) { width_min = 400; }

		var threshold = width_min + (5 * 16) + 10;

		// Painted width (covers clamp, expand, and mobile full-bleed)
		var width = $sidebars.outerWidth();
		if(!width || (width <= 0)) {

			width = parseInt(
				getComputedStyle(document.documentElement)
					.getPropertyValue('--wsf-admin-sidebar-width')
					.trim(),
				10
			);
		}

		var show = !isNaN(width) && (width >= threshold);
		var had = $sidebars.hasClass('wsf-sidebar-primary-nav-icons');

		$sidebars.toggleClass('wsf-sidebar-primary-nav-icons', show);

		if(had !== show) {

			this.sidebar_tab_indicator_refresh();
		}
	}

	// Sidebar - Nav click (primary tabs)
	$.WS_Form.prototype.sidebar_nav_click_init = function() {

		$(document).off('click.wsfSidebarNav').on('click.wsfSidebarNav', '[data-action-sidebar]', function(e) {

			var $button = $(this);

			// External / LITE upgrade links
			if($button.is('a[href]') && $button.attr('href') && ($button.attr('href') !== '#') && $button.attr('target') === '_blank') {

				return;
			}

			e.preventDefault();

			// Save changes on any open objects
			$.WS_Form.this.object_save_changes();

			var id = $button.attr('data-action-sidebar');
			var sidebar_current = $('#wsf-sidebars').attr('data-current');

			if(id == sidebar_current) {

				// Primary tabs stay open; Knowledge Base / re-click support toggles via reset
				if($.WS_Form.this.sidebar_is_primary(id)) { return; }

				$.WS_Form.this.sidebar_reset();
				return;
			}

			var meta_key_open_function = 'sidebar_' + id + '_open';
			if(typeof window[meta_key_open_function] === 'function') {

				var obj_outer = $('#wsf-sidebar-' + id);
				var obj_inner = $('.wsf-sidebar-inner', obj_outer);

				window[meta_key_open_function]($.WS_Form.this, obj_inner, $button);

			} else {

				$.WS_Form.this.sidebar_open(id);
			}
		});

		// Links activate on Enter. Space should select a primary tab too.
		$(document).off('keydown.wsfSidebarNav').on('keydown.wsfSidebarNav', '.wsf-sidebar-primary-nav [data-action-sidebar]', function(e) {

			if((e.key !== ' ') || e.repeat) { return; }

			var $button = $(this);

			if($button.is('a[href]') && $button.attr('href') && ($button.attr('href') !== '#') && $button.attr('target') === '_blank') {

				return;
			}

			e.preventDefault();
			$button.trigger('click');
		});
	}

	// Sidebar - Expand / Contract init
	$.WS_Form.prototype.sidebar_expand_contract_init = function() {

		// Expand button event (delegated — panels rebuild their headers)
		$('#wsf-sidebars').off('click.wsfSidebarExpand').on('click.wsfSidebarExpand', '[data-action="wsf-sidebar-expand"]', function() {

			var $sidebars = $('#wsf-sidebars');
			var $sidebar = $(this).closest('.wsf-sidebar');

			// Primary-nav trailing control sits outside any panel
			if(!$sidebar.length) {

				$sidebar = $sidebars.children('.wsf-sidebar-open').first();
			}

			if(!$sidebar.length) { return; }

			$.WS_Form.this.sidebar_expanded_obj = $sidebar;
			$sidebar.addClass('wsf-sidebar-expanded');
			$sidebars.addClass('wsf-sidebars-expanded');

			// Icons + underlines for the expanded width (no chase)
			$.WS_Form.this.sidebar_primary_nav_icons_sync();
			$.WS_Form.this.sidebar_tab_indicator_refresh_instant();
		});

		// Contract button event
		$('#wsf-sidebars').off('click.wsfSidebarContract').on('click.wsfSidebarContract', '[data-action="wsf-sidebar-contract"]', function() {

			$.WS_Form.this.sidebar_resize_reset();
		});

		// Close full-bleed layout-editor rail (ignore submissions sidebar close)
		$('#wsf-sidebars').off('click.wsfSidebarClose').on('click.wsfSidebarClose', '[data-action="wsf-sidebar-close"]', function(e) {

			if($(this).closest('#wsf-sidebar-submit').length) { return; }
			if(!$('#wsf-sidebars').hasClass('wsf-sidebars-rail')) { return; }

			e.preventDefault();

			var sidebar_current = $('#wsf-sidebars').attr('data-current');
			$.WS_Form.this.sidebar_close(sidebar_current);
		});
	}

	// Sidebar - Render
	$.WS_Form.prototype.sidebar_render = function(id) {

		// Add wrapper
		this.sidebar_wrapper_add(id);

		var sidebar_config = $.WS_Form.settings_form.sidebars[id];

		var sidebar_static = (typeof sidebar_config.static !== 'undefined') ? sidebar_config.static : false;
		var sidebar_buttons = (typeof sidebar_config.buttons !== 'undefined') ? sidebar_config.buttons : false;
		var sidebar_expand = (typeof sidebar_config.expand !== 'undefined') ? sidebar_config.expand : false;
		var sidebar_url = (typeof sidebar_config.url !== 'undefined') ? sidebar_config.url : false;
		var sidebar_pro_required = (typeof sidebar_config.pro_required !== 'undefined') ? sidebar_config.pro_required : false;
		var sidebar_label = (typeof sidebar_config.label !== 'undefined') ? sidebar_config.label : 'Title';
		var sidebar_icon = (typeof sidebar_config.icon !== 'undefined') ? sidebar_config.icon : 'default';
		var sidebar_nav = (typeof sidebar_config.nav !== 'undefined') ? sidebar_config.nav : false;

		// Direct link or PRO upgrade modal only (e.g. LITE Conditions) — no panel
		if(sidebar_url || sidebar_pro_required) { return; }

		// Get dom objects
		var obj_outer = $('#wsf-sidebar-' + id);

		if(sidebar_nav) {

			obj_outer.addClass('wsf-sidebar-primary');
		}

		// Primary rail panels: header is hidden; help lives in the footer
		var chrome_in_footer = (
			(id === 'conditional') ||
			(id === 'action') ||
			(id === 'form')
		) && $('#wsf-sidebars').hasClass('wsf-sidebars-rail');

		// Build knowledge base HTML (non-rail / non-footer panels only)
		var sidebar_kb_html = '';
		if(!chrome_in_footer && (typeof sidebar_config.kb_url !== 'undefined')) {

			var kb_url = this.get_plugin_website_url(sidebar_config.kb_url, 'sidebar');
			sidebar_kb_html = '<a class="wsf-kb-url" href="' + this.esc_url(kb_url) + '" target="_blank"' + this.esc_attr_tooltip(this.language('field_kb_url'), 'bottom-right') + ' tabindex="-1">' + this.svg('question-circle') + '</a>';
		}

		if(chrome_in_footer) { sidebar_expand = false; }

		// Build logo HTML
		var sidebar_logo_html = (typeof sidebar_config.logo !== 'undefined') ? sidebar_config.logo : '';

		obj_outer.html(this.sidebar_title(this.svg(sidebar_icon), sidebar_label, '', sidebar_kb_html, '', sidebar_expand, sidebar_logo_html));

		// Render static sidebar content
		if(sidebar_static && (typeof sidebar_config.meta !== 'undefined')) {

			// Clear sidebar caches
			this.sidebar_cache_clear(obj_outer);
			var sidebar_return = this.sidebar_html('form', this.form_id, this.form, sidebar_config.meta, false, true, true, false, sidebar_buttons);
			var sidebar_html_tabs = sidebar_return.html_tabs;
			var sidebar_html = sidebar_return.html;
			var sidebar_html_buttons = sidebar_return.html_buttons;
			var sidebar_inits = sidebar_return.inits;

			// Tabs
			obj_outer.append(sidebar_html_tabs);

			// Inner
			obj_outer.append('<div class="wsf-sidebar-inner">' + sidebar_html + '</div>');

			// Buttons
			obj_outer.append(sidebar_html_buttons);

			// Get inner
			var obj_inner = $('.wsf-sidebar-inner', obj_outer);

			// Initialize
			this.sidebar_inits(sidebar_inits, obj_outer, obj_inner);
		}
	}

	// Sidebar - Upgrade notice (LITE)
	$.WS_Form.prototype.sidebar_upgrade_html = function(copy_key, medium) {

		var upgrade_url = this.get_plugin_website_url('/pricing/', medium ? medium : 'sidebar_upgrade');

		return '<div class="wsf-sidebar-upgrade">' +
			'<div class="wsf-sidebar-upgrade-icon" aria-hidden="true">' + this.svg('unlock') + '</div>' +
			'<div class="wsf-sidebar-upgrade-content">' +
				'<div class="wsf-sidebar-upgrade-title">' + this.language('sidebar_upgrade_title') + '</div>' +
				'<div class="wsf-sidebar-upgrade-copy">' + this.language(copy_key) + '</div>' +
			'</div>' +
			'<a class="button button-primary wsf-sidebar-upgrade-button" href="' + this.esc_url(upgrade_url) + '" target="_blank">' + this.language('sidebar_upgrade_button') + '</a>' +
		'</div>';
	}

	// Sidebar - Resize - Init
	$.WS_Form.prototype.sidebar_resize_init = function() {

		var ws_this = this;

		$('#wsf-sidebars').on('mousedown', '.wsf-sidebar-resize', function(e) {

			e.preventDefault();

			var handle_el = this;
			var start_x = e.clientX;

			var width_current = getComputedStyle(document.documentElement)
				.getPropertyValue('--wsf-admin-sidebar-width')
				.trim();

			// Start from the width currently painted (may already be viewport-clamped)
			var width_start = parseInt(width_current, 10) || parseInt(ws_form_settings.sidebar_width, 10);

			var width_new = width_start;

			var width_min = parseInt(ws_form_settings.sidebar_width_min, 10);
			var width_max = parseInt(ws_form_settings.sidebar_width_max, 10);

			// Disable tab indicator transitions while dragging
			$('#wsf-sidebars').addClass('wsf-sidebars-resizing');

			// Keep handle in active (dark blue) style while dragging, even if pointer leaves it
			handle_el.classList.add('wsf-sidebar-resize-active');

			function on_drag(e) {

				var delta_x = start_x - e.clientX;
				width_new = width_start + (delta_x * (ws_form_settings.rtl ? -1 : 1));

				if(width_new < width_min) { width_new = width_min; }
				if(width_new > width_max) { width_new = width_max; }

				// Layout editor rail: do not drag wider than the editor itself
				if($('#wsf-layout-editor').length) {

					var available = ws_this.sidebar_width_available();
					if((available > 0) && (width_new > available)) { width_new = available; }
				}

				ws_this.sidebar_width_preferred = width_new;
				$(':root').css('--wsf-admin-sidebar-width', width_new + 'px');
				ws_this.sidebar_primary_nav_icons_sync();
				ws_this.sidebar_tab_indicator_refresh();
			}

			function on_stop() {

				$(document).off('mousemove.sidebarResize', on_drag);
				$(document).off('mouseup.sidebarResize', on_stop);

				ws_this.sidebar_width_preferred = width_new;
				ws_this.sidebar_width_apply_constrained();

				// Final size with transitions still off, then re-enable
				ws_this.sidebar_tab_indicator_refresh();
				handle_el.classList.remove('wsf-sidebar-resize-active');
				$('#wsf-sidebars').removeClass('wsf-sidebars-resizing');

				// Push width to API
				if(width_start != width_new) {

					var params = {

						sidebar_width: width_new,
						sidebar_context: ws_form_settings.sidebar_context ? ws_form_settings.sidebar_context : 'edit'
					};

					$.WS_Form.this.api_call('sidebar/width/', 'POST', params, function(response) {

						// Loader off
						$.WS_Form.this.loader_off();
					});
				}
			}

			$(document).on('mousemove.sidebarResize', on_drag);
			$(document).on('mouseup.sidebarResize', on_stop);
		});
	}

	// Sidebar - Resize - Reset
	$.WS_Form.prototype.sidebar_resize_reset = function(sidebar_obj) {

		var $sidebars = $('#wsf-sidebars');

		if($.WS_Form.this.sidebar_expanded_obj !== false) {

			$.WS_Form.this.sidebar_expanded_obj.removeClass('wsf-sidebar-expanded');
		}

		$sidebars.removeClass('wsf-sidebars-expanded');

		$.WS_Form.this.sidebar_expanded_obj = false;

		// Icons + underlines for the restored width (no chase)
		$.WS_Form.this.sidebar_primary_nav_icons_sync();
		$.WS_Form.this.sidebar_tab_indicator_refresh_instant();
	}

	// Sidebar - Add wrapper
	$.WS_Form.prototype.sidebar_wrapper_add = function(id) {

		var sidebar_html = '<div id="wsf-sidebar-' + id + "\" class=\"wsf-sidebar wsf-sidebar-closed\"></div>\n\n";
		$('#wsf-sidebars').append(sidebar_html);
	}

	// Sidebar - History - Init
	$.WS_Form.prototype.sidebar_form_history = function() {

		var obj = $('.wsf-form-history ul');

		// Clear history ul
		obj.empty();

		// Render each history li (last first)
		for(var i = (this.form_history.length - 1); i >= 0 ; i--) {

			var form_history_single = this.form_history[i].history;

			// Build description
			var history_description = '';

			if(i == 0) {

				history_description = $.WS_Form.settings_form.history.initial;

			} else {

				// Get verb
				var verb = $.WS_Form.settings_form.history.method[form_history_single.method];

				// Get object name
				var direct_object = '';

				if(typeof form_history_single.id !== 'undefined') {

					var object_id = form_history_single.id;

					// Add label
					if(typeof form_history_single.label !== 'undefined') {

						direct_object = ' <span class="wsf-history-highlight">' + this.esc_html(form_history_single.label) + '</span>';
					}
				}

				history_description = verb + direct_object;
			}

			// Build history HTML (form_history_single.date + '<br />' +)
			var history_html = '<li data-id="' + this.esc_attr(i) + '"' + ((this.history_index == i) ? ' class="wsf-history-current"' : '') + '><div class="date">' + form_history_single.time + '</div><div class="description">' + history_description + '</div></li>';

			// Add to obj
			obj.append(history_html);

			// Get newly added li
			var newLI = obj.find('li[data-id="' + this.esc_selector(i) + '"]').first();

			// Mouse - Enter
			if(!this.touch_device) {

				newLI.on('mouseenter', function() {

					var history_index = $(this).attr('data-id');

					// Pull the history
					$.WS_Form.this.history_pull(history_index);

					// Update history classes
					$.WS_Form.this.sidebar_form_history_classes(history_index);
				});
			}

			// Click
			newLI.on('click', function() {

				// Get history indexThis
				$.WS_Form.this.history_index = parseInt($(this).attr('data-id'), 10);

				// Pull the history
				$.WS_Form.this.history_pull($.WS_Form.this.history_index, true, true);

				// Update history classes
				$.WS_Form.this.sidebar_form_history_classes($.WS_Form.this.history_index);
			});
		}

		// Update history classes
		this.sidebar_form_history_classes();

		// Update rollback control
		this.sidebar_form_history_rollback_render();
	}

	// History - Update classes
	$.WS_Form.prototype.sidebar_form_history_classes = function(index) {

		if(typeof index === 'undefined') { index = this.history_index; }

		$('.wsf-form-history ul li').each(function() {

			// Reset
			$(this).removeClass('wsf-history-current').removeClass('wsf-history-undo').removeClass('wsf-history-redo');

			var history_id = parseInt($(this).attr('data-id'), 10);
			if(history_id == index) { $(this).addClass('wsf-history-current'); }
			if(history_id > index) { $(this).addClass('wsf-history-redo'); }
			if(history_id < index) { $(this).addClass('wsf-history-undo'); }
		});
	}

	// History - Push
	$.WS_Form.prototype.history_push = function(data) {

		// Update preview window
		this.form_preview_update();

		// Clear history after current history index
		this.form_history = this.form_history.slice(0, (this.history_index + 1));

		var data = $.extend(true, {}, data); // Deep clone

		// Add data to form_history
		if(typeof data.history !== 'undefined') {

			if(data.history !== false) {

				// New history object
				var history_object = {

					'form':	data.form,
					'history':	data.history
				};

				// Push form to history
				this.form_history.push(history_object);
			}
		}

		// Calculate number of history steps
		this.history_index = (this.form_history.length - 1);

		// Re-render history
		this.sidebar_form_history();

		// Update undo / redo buttons
		this.undo_redo_update();

		// Breakpoint buttons
		this.breakpoint_buttons();
	}

	// History - Pull
	$.WS_Form.prototype.history_pull = function(index, push_to_api, preview_update) {

		if(typeof push_to_api === 'undefined') { push_to_api = false; }
		if(typeof preview_update === 'undefined') { preview_update = false; }

		// Loader on
		this.loader_on();

		// Reset sidebar
		this.sidebar_reset();

		// Get previous state
		this.form = $.extend(true, {}, this.form_history[index].form);

		// Build data cache
		this.data_cache_build();

		if(push_to_api) {

			// Push form
			this.form_put(true, true, true, preview_update);	// true = Full push / Does form_build as part of form_put

		} else {

			// Render form
			this.form_build();

			// Loader off
			this.loader_off();
		}
	}

	// Button - Undo (Reduces history_index by one)
	$.WS_Form.prototype.undo = function() {


		// Decrement history index
		if(this.history_index == 0) { return false; }

		// Make sure we aren't at the beginning of the history
		var history_length = this.form_history.length;

		// If there is 1 or less length, we cannot undo. Index 0 / Length 1 = original form.
		if(history_length <= 1) { return false; }

		// Reduce history index by 1
		this.history_index--;

		// Process the history at index
		this.history_pull(this.history_index, true, true);

		// Re-render history
		this.sidebar_form_history();

		// Re-render undo redo buttons
		this.undo_redo_update();
	}

	// Button - Redo (Increases history_index by one)
	$.WS_Form.prototype.redo = function() {


		// Calculate number of history steps
		var history_length = this.form_history.length;

		// Make sure we aren't already at end of history
		if(this.history_index == (history_length - 1)) { return false; }

		// Increase history index by 1
		this.history_index++;

		// Process the history at index
		this.history_pull(this.history_index, true, true);

		// Re-render history
		this.sidebar_form_history();

		// Re-render undo redo buttons
		this.undo_redo_update();
	}

	$.WS_Form.prototype.undo_redo_update = function() {

		// Calculate number of history steps
		var history_length = this.form_history.length;

		// Render undo button
		if(this.history_index > 0) {

			// Hide number if > 99
			var history_index = (this.history_index > 99) ? '' : this.history_index;

			// Show undo button count. Stay in the tab order when inactive.
			$('[data-action="wsf-undo"]').removeClass('wsf-undo-inactive').attr('aria-disabled', 'false').find('.count').html(history_index);

		} else {

			// Hide undo button count
			$('[data-action="wsf-undo"]').addClass('wsf-undo-inactive').attr('aria-disabled', 'true').find('.count').html('');
		}

		// Render redo button
		if(this.history_index < (history_length - 1)) {

			// Hide number if > 99
			var history_index = (this.history_index > 99) ? '' : (history_length - 1) - this.history_index;

			// Show redo button count. Stay in the tab order when inactive.
			$('[data-action="wsf-redo"]').removeClass('wsf-redo-inactive').attr('aria-disabled', 'false').find('.count').html(history_index);

		} else {

			// Hide redo button cont
			$('[data-action="wsf-redo"]').addClass('wsf-redo-inactive').attr('aria-disabled', 'true').find('.count').html('');
		}
	}

	// Confirm modal (replaces browser confirm())
	$.WS_Form.prototype.confirm_modal = function(message, confirm_callback, options) {

		if(typeof options !== 'object' || !options) { options = {}; }

		var title = (typeof options.title !== 'undefined') ? options.title : this.language('confirm');
		var confirm_label = (typeof options.confirm_label !== 'undefined') ? options.confirm_label : this.language('confirm');
		var cancel_label = (typeof options.cancel_label !== 'undefined') ? options.cancel_label : this.language('cancel');
		var close_label = this.language('close');
		var confirm_button_class = (typeof options.confirm_button_class !== 'undefined') ? options.confirm_button_class : 'button-primary';
		var cancel_callback = (typeof options.cancel_callback === 'function') ? options.cancel_callback : false;
		var confirm_url = (typeof options.confirm_url !== 'undefined') ? options.confirm_url : false;
		var cancel_url = (typeof options.cancel_url !== 'undefined') ? options.cancel_url : false;
		var html = (typeof options.html !== 'undefined') ? options.html : false;

		if(!this.confirm_modal_instance) {

			this.confirm_modal_instance = new WS_Form_Modal({

				id: 'wsf-confirm-modal',
				close_label: close_label,
				buttons: {

					cancel: { action: 'wsf-cancel' },
					primary: { action: 'wsf-confirm' }
				},
				on_close: function(reason) {

					var modal_obj = this.modal_obj;
					var cb_cancel = modal_obj.data('wsf-cancel-callback');

					modal_obj.data('wsf-confirm-callback', false);
					modal_obj.data('wsf-cancel-callback', false);
					modal_obj.data('wsf-confirm-url', false);
					modal_obj.data('wsf-cancel-url', false);

					if(
						((reason === 'escape') || (reason === 'backdrop') || (reason === 'close') || (reason === 'cancel')) &&
						(typeof cb_cancel === 'function')
					) {
						cb_cancel();
					}
				},
				on_action: function(action, button_obj, e) {

					var modal_obj = this.modal_obj;

					if(action === 'wsf-cancel') {

						e.preventDefault();

						var url_cancel = modal_obj.data('wsf-cancel-url');
						if(url_cancel) {

							this.close('cancel_url');
							window.open(url_cancel, '_blank');
							return;
						}

						this.close('cancel');
						return;
					}

					if(action === 'wsf-confirm') {

						e.preventDefault();

						var url_confirm = modal_obj.data('wsf-confirm-url');
						var cb_confirm = modal_obj.data('wsf-confirm-callback');

						this.close('confirm');

						if(url_confirm) {

							window.open(url_confirm, '_blank');
							return;
						}

						if(typeof cb_confirm === 'function') {

							cb_confirm();
						}
					}
				}
			});
		}

		var modal = this.confirm_modal_instance;
		var modal_obj = modal.modal_obj;

		// Store callbacks / URLs
		modal_obj.data('wsf-confirm-callback', (typeof confirm_callback === 'function') ? confirm_callback : false);
		modal_obj.data('wsf-cancel-callback', cancel_callback);
		modal_obj.data('wsf-confirm-url', confirm_url);
		modal_obj.data('wsf-cancel-url', cancel_url);

		// Title
		modal.set_title(title);
		$('.wsf-modal-close', modal_obj).attr({'title': close_label, 'aria-label': close_label});

		// Message(s)
		var messages = [];
		if(Array.isArray(message)) {

			messages = message;

		} else if(typeof message === 'string') {

			// Split on double newlines into paragraphs; single newlines become <br>
			var parts = message.split(/\n\n+/);
			for(var i = 0; i < parts.length; i++) {

				if(parts[i] !== '') { messages.push(parts[i]); }
			}
		}

		var content_html = '';
		for(var m = 0; m < messages.length; m++) {

			var message_html = html ? String(messages[m]) : this.esc_html(String(messages[m]));
			message_html = this.replace_all(message_html, '\n', '<br />');
			content_html += '<p>' + message_html + '</p>';
		}
		modal.set_content(content_html);

		// Buttons
		modal.cancel_button_obj().text(cancel_label);
		modal.primary_button_obj().text(confirm_label).attr('class', 'button ' + confirm_button_class);

		// Show
		modal.open();
	}

	// Confirm modal - Close
	$.WS_Form.prototype.confirm_modal_close = function(run_cancel_callback) {

		if(!this.confirm_modal_instance) { return; }

		this.confirm_modal_instance.close(run_cancel_callback ? 'cancel' : 'programmatic');
	}

	// Popover - Render
	$.WS_Form.prototype.popover = function(message, buttons, obj, confirm_function) {

		var ws_this = this;

		// Reset popovers
		this.popover_reset();
		$('body').addClass('wsf-scroll-lock');
		$('.wsf-group.wsf-ui-cancel').removeClass('wsf-ui-cancel');
		$('.wsf-section.wsf-ui-cancel').removeClass('wsf-ui-cancel');
		$('.wsf-field-wrapper.wsf-ui-cancel').removeClass('wsf-ui-cancel');
		$('.wsf-data-grid-group-tab.wsf-ui-cancel').removeClass('wsf-ui-cancel');

		var popover_obj = $('#wsf-popover');

		// Escape page overflow / stacking so fixed sidebars cannot cover the popover
		popover_obj.appendTo('body');

		var popover_html = '<p>' + message + '</p>';

		// Add class
		obj.addClass('wsf-ui-cancel');

		// Get object type
		var object = this.get_object_type(obj);

		// Read data attributes
		var object_id = obj.attr('data-id');

		// Object specific functions
		switch(object) {

			case 'group' :

				// Add cancel class to tab
				$('.wsf-group-tab[data-id="' + this.esc_selector(object_id) + '"]').addClass('wsf-ui-cancel');

				break;

			case 'data-grid-group-tab' :

				// Add cancel class to tab content
				$($('a', obj).attr('href')).addClass('wsf-ui-cancel');

				break;			
		}

		for(var key in buttons) {

			if(!buttons.hasOwnProperty(key)) { continue; }

			var button = buttons[key];

			var button_label = button.label;
			var button_action = button.action;
			var button_class = '';

			if(typeof button.class !== 'undefined') { button_class = button.class; }

			popover_html += '<button class="wsf-button wsf-button-small';
			if(button_class != '') { popover_html += ' ' + button_class; }
			popover_html += '" data-action="' + this.esc_attr(button_action) + '">' + this.esc_html(button_label) + '</button>';
		}

		// Render popover
		popover_obj.html(popover_html);

		// Show popover
		popover_obj.css({ opacity: 0, position: 'fixed' });
		popover_obj.show();		// Need to show here prior to calculating width and height

		// Position (fixed / viewport)
		this.popover_anchor_obj = obj;
		this.popover_position(obj);

		// Keep aligned with viewport / sidebar resize
		$(window).off('resize.wsf_popover').on('resize.wsf_popover', function() {

			ws_this.popover_position(ws_this.popover_anchor_obj);
		});

		if(typeof MutationObserver !== 'undefined') {

			this.popover_resize_observer = new MutationObserver(function() {

				ws_this.popover_position(ws_this.popover_anchor_obj);
			});
			this.popover_resize_observer.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
		}

		// Button event handles
		popover_obj.find('button[data-action]').each(function() {

			$(this).on('click', function(e) {

				e.preventDefault();

				var action = $(this).attr('data-action');

				switch(action) {

					case 'wsf-confirm' :

					if(typeof confirm_function === 'function') {

						confirm_function();
					}
					break;
				}

				// Hide 
				$.WS_Form.this.popover_reset();

				obj.removeClass('wsf-ui-cancel');

				// Get object type
				var object = $.WS_Form.this.get_object_type(obj);

				// Read data attributes
				var object_id = obj.attr('data-id');

				// Object specific functions
				switch(object) {

					case 'group' :

						// Remove cancel class from tab
						$('.wsf-group-tab[data-id="' + $.WS_Form.this.esc_selector(object_id) + '"]').removeClass('wsf-ui-cancel');

						break;

					case 'data-grid-group-tab' :

						// Remove cancel class from tab content
						$($('a', obj).attr('href')).removeClass('wsf-ui-cancel');

						break;			
				}
			});

		});

		popover_obj.css({ opacity: 1 });
	}

	// Popover - Position (fixed / viewport coords)
	$.WS_Form.prototype.popover_position = function(obj) {

		var popover_obj = $('#wsf-popover');
		if(!popover_obj.length || !popover_obj.is(':visible') || !obj || !obj.length) { return; }

		var rect = obj[0].getBoundingClientRect();
		var popover_width = popover_obj.innerWidth();
		var popover_height = popover_obj.innerHeight() + 6;
		var position_left = rect.left + (rect.width / 2) - (popover_width / 2);
		var position_top = rect.top - popover_height;

		// Keep within admin content / viewport
		var wpcontent_el = document.getElementById('wpcontent');
		if(wpcontent_el) {

			var wpcontent_rect = wpcontent_el.getBoundingClientRect();
			if(position_left < wpcontent_rect.left) { position_left = wpcontent_rect.left; }
			if(position_top < wpcontent_rect.top) { position_top = wpcontent_rect.top; }
		}
		if((position_left + popover_width) > window.innerWidth) { position_left = window.innerWidth - popover_width; }

		popover_obj.css({ left: position_left + 'px', top: position_top + 'px' });
	}

	// Popover - Render - Reset
	$.WS_Form.prototype.popover_reset = function(message, buttons, obj, confirm_function, id) {

		$('body').removeClass('wsf-scroll-lock');
		$(window).off('resize.wsf_popover');
		if(this.popover_resize_observer) {

			this.popover_resize_observer.disconnect();
			this.popover_resize_observer = null;
		}
		this.popover_anchor_obj = null;
		$('#wsf-popover').hide().css({ left: '', top: '' }).html('');
	}

	// Settings - HTML
	$.WS_Form.prototype.settings_html = function(object, object_id, multiple, no_resize) {

		if(typeof no_resize === 'undefined') { no_resize = false; }

		var settings_html = '<ul class="wsf-settings wsf-settings-' + object + (no_resize ? ' wsf-settings-no-resize' : '') + ' wsf-ui-cancel">';

		var buttons = $.WS_Form.settings_form[object].buttons;

		for(var key in buttons) {

			if(!buttons.hasOwnProperty(key)) { continue; }

			var button = buttons[key];

			var button_name = button.name;
			var button_icon = button.icon;

			var button_method = button.method;
			if(!multiple && (button_method == 'clone')) { continue; }

			settings_html += '<li data-id="' + this.esc_attr(object_id) + '" data-action="' + this.esc_attr(button_method) + '"' + this.esc_attr_tooltip(button_name, 'top-center') + '>' + button_icon + '</li>';
		}

		settings_html += '</ul>';

		return settings_html;
	}

	// Settings - Events
	$.WS_Form.prototype.settings_events = function(obj, object) {

		$('.wsf-settings-' + object + ' li', obj).each(function() {

			$(this).on('click', function() {

				var method_function = 'wsf_' + object + '_' + $(this).attr('data-action');

				if(typeof window[method_function], 'function' !== 'undefined') {

					var singleObj = $('.wsf-' + object + (object == 'field' ? '-wrapper' : '') + '[data-id="' + $.WS_Form.this.esc_selector($(this).attr('data-id')) + '"]').first();

					window[method_function]($.WS_Form.this, singleObj, $(this));
				}
			});
		});
	}

	// Column size - Change - HTML
	$.WS_Form.prototype.column_size_change_html = function() {

		return '<div class="wsf-column-size wsf-ui-cancel" title="' + this.language('column_size_change') + '"></div>';
	}

	// Column size - Change - Initialize
	$.WS_Form.prototype.column_size_change_init = function(obj) {

		// Mouse down event
		obj.find('.wsf-column-size').last().on('mousedown', function() {

			// Add class to body
			$('body').addClass('wsf-column-size-change-body');

			// Add class to field
			obj.addClass('wsf-column-size-change');

			// Remember current object being resized
			$.WS_Form.this.column_size_change_obj = obj;

			// Get width of parent
			var ul_width = obj.parent().innerWidth();

			// Find meta for field
			var object_id = obj.attr('data-id');

			// Section
			if(obj.hasClass('wsf-section')) {

				// Add column helper class
				if($.WS_Form.settings_plugin.helper_columns == 'resize') { obj.closest('.wsf-group').addClass('wsf-column-helper'); }

				var object = $.WS_Form.this.section_data_cache[object_id];
			}

			// Field
			if(obj.hasClass('wsf-field-wrapper')) {

				// Add column helper class
				if($.WS_Form.settings_plugin.helper_columns == 'resize') { obj.closest('.wsf-section').addClass('wsf-column-helper'); }

				var object = $.WS_Form.this.field_data_cache[object_id];
			}

			// If using scratch, temporarily use scratch data
			if($.WS_Form.this.object_data_scratch !== false) {

				if($.WS_Form.this.object_data_scratch.id == object_id) {

					object = $.WS_Form.this.object_data_scratch;
				}
			}

			// Get frameworks
			var framework = $.WS_Form.settings_plugin.framework;

			// Get framework
			var framework = $.WS_Form.frameworks.types[framework];

			// Get number of columns
			var framework_column_count = parseInt($.WS_Form.settings_plugin.framework_column_count, 10);

			// Get current framework breakpoints
			var framework_breakpoints = framework.breakpoints;

			// Get current breakpoint
			var breakpoint_current = $.WS_Form.this.get_object_meta_value($.WS_Form.this.form, 'breakpoint');

			// Fallback size
			$.WS_Form.this.column_size = framework_column_count;

			// Run through breakpoints and get size of closest sibling
			var offset = 0;
			for(var breakpoint_key in framework_breakpoints) {

				if(!framework_breakpoints.hasOwnProperty(breakpoint_key)) { continue; }

				var breakpoint = framework_breakpoints[breakpoint_key];

				// Column size

				// Get meta key
				var meta_key = 'breakpoint_size_' + breakpoint_key;

				// Get meta value
				var meta_value = $.WS_Form.this.get_object_meta_value(object, meta_key, '', false);
				if(meta_value != '') {

					$.WS_Form.this.column_size = parseInt(meta_value, 10);
				}

				// Offset

				// Get meta key
				var meta_key = 'breakpoint_offset_' + breakpoint_key;

				// Get meta value
				var meta_value = $.WS_Form.this.get_object_meta_value(object, meta_key, '', false);
				if(meta_value != '') {

					offset = parseInt(meta_value, 10);
				}

				// If we are at the current breakpoint, break out of loop
				if(breakpoint_key == breakpoint_current) { break; }
			}

			// Reset old breakpoint size
			$.WS_Form.this.column_size_old = $.WS_Form.this.column_size;

			// Get object left position
			var obj_offset = obj.offset();
			var obj_left = obj_offset.left;

			// Object width
			var obj_width = obj.width();

			// Calculate max size
			var column_size_max = framework_column_count - offset;

			// Event - Mouse move
			$(document).on('mousemove',function(e) {

				e.preventDefault();

				$.WS_Form.this.column_size_change(e, obj, obj_left, obj_width, ul_width, object, column_size_max);
			});

			// Event - Mouse up
			$(document).on('mouseup', function() {

				$.WS_Form.this.column_size_change_release();
			});
		});
	}

	// Column size - Change (Called on mousemove)
	$.WS_Form.prototype.column_size_change = function(e, obj, obj_left, obj_width, ul_width, object, column_size_max) {

		if(this.column_size_change_obj !== false) {

			// Get relative x position
			if(ws_form_settings.rtl) {

				var mouse_offset_x = (obj_left + obj_width) - e.pageX;

			} else {

				var mouse_offset_x = e.pageX - obj_left;
			}
			if(mouse_offset_x < 0) { mouse_offset_x = 0; }

			// Get number of columns
			var framework_column_count = parseInt($.WS_Form.settings_plugin.framework_column_count, 10);

			// Calculate new size
			var column_size_new = Math.round(((mouse_offset_x / ul_width) * framework_column_count) + 0.5);
			if(column_size_new < 1) { column_size_new = 1; }
			if(column_size_new > column_size_max) { column_size_new = column_size_max; }

			// If we have calculated a new size, write it to the form object and write the field class
			if(column_size_new != this.column_size) {

				// Remove old classes
				this.column_classes_render(obj, object, false);

				// Get current breakpoint
				var breakpoint = this.get_object_meta_value(this.form, 'breakpoint');

				// Update object
				this.column_size_set(object, breakpoint, column_size_new);

				// Add new classes
				this.column_classes_render(obj, object);

				var object_id = obj.attr('data-id');
				var object_type = this.get_object_type(obj);

				// Render framework sizes in sidebar?
				if(
					($.WS_Form.this.object_data_scratch !== false) &&
					$('#wsf-sidebar-' + object_type + ' .wsf-breakpoint-sizes').length
				) {

					if($.WS_Form.this.object_data_scratch.id == object_id) {

						// Render framework sizes in sidebar
						$('#wsf-sidebar-' + object_type + ' .wsf-breakpoint-sizes').get(0).render();
					}
				}

				// Remember column size
				this.column_size = column_size_new;
			}
		}
	}

	// Column size - Size - Release
	$.WS_Form.prototype.column_size_change_release = function() {

		// Unbind event handlers
		$(document).off('mouseup').off('mousemove');

		var obj = this.column_size_change_obj;

		// Only runs if field resize in progress
		if(this.column_size_change_obj !== false) {

			// If field size has chanegd
			if(this.column_size != this.column_size_old) {

				// Loader on
				this.loader_on();

				// Get object ID
				var api_object_id = obj.attr('data-id');

				// Determine object being resized
				var api_object_type = false;
				var api_params = {};

				// Get current breakpoint
				var breakpoint = this.get_object_meta_value(this.form, 'breakpoint');

				// Section
				if(obj.hasClass('wsf-section')) {

					// Update object (To ensure we overwrite any updates from the API)
					this.column_size_set(this.section_data_cache[api_object_id], breakpoint, this.column_size);

					var object = this.section_data_cache[api_object_id];

					api_object_type = 'section';
					api_params = {'section': this.section_data_cache[api_object_id]};
				}

				// Field
				if(obj.hasClass('wsf-field-wrapper')) {

					// Update object (To ensure we overwrite any updates from the API)
					this.column_size_set(this.field_data_cache[api_object_id], breakpoint, this.column_size);

					var object = this.field_data_cache[api_object_id];

					api_object_type = 'field';
					api_params = {'field': object};

					// Optimize orientation breakpoints
					var field_type = (typeof object.type !== 'undefined') ? object.type : false;
					switch(field_type) {

						case 'checkbox' :
						case 'radio' :

							this.orientation_breakpoint_optimize(object);
					}
				}

				if(api_object_type === false) { return false; }

				// Optimize
				this.breakpoint_optimize(object);

				// Add history method
				api_params.history_method = 'put_resize';

				// Call AJAX request
				this.api_call(api_object_type + '/' + api_object_id + '/put/', 'POST', api_params, function(response) {

					// Loader off
					$.WS_Form.this.loader_off();
				});
			}

			// Remove class from field
			obj.removeClass('wsf-column-size-change');

			// Remove column helper class
			if($.WS_Form.settings_plugin.helper_columns == 'resize') { $('.wsf-column-helper').removeClass('wsf-column-helper'); }

			// Remove class from body
			$('body').removeClass('wsf-column-size-change-body');

			// Reset
			this.column_size_change_obj = false;
			this.column_size = 0;
		}
	}

	// Column size - Set
	$.WS_Form.prototype.column_size_set = function(object, breakpoint, size) {

		// Set breakpoint size meta in object
		this.set_object_meta_value(object, 'breakpoint_size_' + breakpoint, size);
	}

	// Column size - Change - HTML
	$.WS_Form.prototype.offset_change_html = function() {

		return '<div class="wsf-offset wsf-ui-cancel" title="' + this.language('offset_change') + '"></div>';
	}

	// Column size - Change - Initialize
	$.WS_Form.prototype.offset_change_init = function(obj) {

		// Mouse down event
		obj.find('.wsf-offset').last().on('mousedown', function() {

			// Add class to body
			$('body').addClass('wsf-offset-change-body');

			// Add class to field
			obj.addClass('wsf-offset-change');

			// Remember current object being resized
			$.WS_Form.this.offset_change_obj = obj;

			// Get width of parent
			var ul_width = obj.parent().innerWidth();

			// Find meta for field
			var object_id = parseInt(obj.attr('data-id'), 10);

			// Section
			if(obj.hasClass('wsf-section')) {

				// Add column helper class
				if($.WS_Form.settings_plugin.helper_columns == 'resize') { obj.closest('.wsf-group').addClass('wsf-column-helper'); }

				var object = $.WS_Form.this.section_data_cache[object_id];
			}

			// Field
			if(obj.hasClass('wsf-field-wrapper')) {

				// Add column helper class
				if($.WS_Form.settings_plugin.helper_columns == 'resize') { obj.closest('.wsf-section').addClass('wsf-column-helper'); }

				var object = $.WS_Form.this.field_data_cache[object_id];
			}

			// If using scratch, temporarily use scratch data
			if($.WS_Form.this.object_data_scratch !== false) {

				if($.WS_Form.this.object_data_scratch.id == object_id) {

					object = $.WS_Form.this.object_data_scratch;
				}
			}

			// Get frameworks
			var framework = $.WS_Form.settings_plugin.framework;

			// Get framework
			var framework = $.WS_Form.frameworks.types[framework];

			// Get number of columns
			var framework_column_count = parseInt($.WS_Form.settings_plugin.framework_column_count, 10);

			// Get current framework breakpoints
			var framework_breakpoints = framework.breakpoints;

			// Get current breakpoint
			var breakpoint_current = $.WS_Form.this.get_object_meta_value($.WS_Form.this.form, 'breakpoint');

			// Fallback size
			$.WS_Form.this.offset = 0;

			// Run through breakpoints and get size of closest sibling
			var breakpoint_index = 0;
			for(var breakpoint_key in framework_breakpoints) {

				if(!framework_breakpoints.hasOwnProperty(breakpoint_key)) { continue; }

				var breakpoint = framework_breakpoints[breakpoint_key];

				if(breakpoint_index == 0) {

					var column_size = (typeof breakpoint.column_size_default !== 'undefined') ? (breakpoint.column_size_default == 'column_count' ? framework_column_count : breakpoint.column_size_default) : column_size_default;
				}

				// Offset

				// Get meta key
				var meta_key = 'breakpoint_offset_' + breakpoint_key;

				// Get meta value
				var meta_value = $.WS_Form.this.get_object_meta_value(object, meta_key, '', false);
				if(meta_value != '') {

					$.WS_Form.this.offset = parseInt(meta_value, 10);
				}

				// Column size

				// Get meta key
				var meta_key = 'breakpoint_size_' + breakpoint_key;

				// Get meta value
				var meta_value = $.WS_Form.this.get_object_meta_value(object, meta_key, '', false);
				if(meta_value != '') {

					column_size = parseInt(meta_value, 10);
				}

				// If we are at the current breakpoint, break out of loop
				if(breakpoint_key == breakpoint_current) { break; }

				breakpoint_index++;
			}

			// Reset old breakpoint size
			$.WS_Form.this.offset_old = $.WS_Form.this.offset;

			// Get object left position
			var obj_offset = obj.offset();
			var obj_left = obj_offset.left;

			// Get object width
			var obj_width = obj.width();

			// Calculate max size
			var offset_max = framework_column_count - column_size;

			// Event - Mouse move
			$(document).on('mousemove',function(e) {

				e.preventDefault();

				$.WS_Form.this.offset_change(e, obj, obj_left, obj_width, ul_width, object, offset_max);
			});

			// Event - Mouse up
			$(document).on('mouseup', function() {

				$.WS_Form.this.offset_change_release();
			});
		});
	}

	// Column size - Change (Called on mousemove)
	$.WS_Form.prototype.offset_change = function(e, obj, obj_left, obj_width, ul_width, object, offset_max) {

		if(this.offset_change_obj !== false) {

			// Get relative x position
			if(ws_form_settings.rtl) {

				var mouse_offset_x = (obj_left + obj_width) - e.pageX;

			} else {

				var mouse_offset_x = e.pageX - obj_left;
			}

			// Get number of columns
			var framework_column_count = parseInt($.WS_Form.settings_plugin.framework_column_count, 10);

			// Calculate new size
			var offset_new = $.WS_Form.this.offset_old + Math.round(((mouse_offset_x / ul_width) * framework_column_count) + 0.5) - 1;

			if(offset_new < 0) { offset_new = 0; }
			if(offset_new > offset_max) { offset_new = offset_max; }

			// If we have calculated a new size, write it to the form object and write the field class
			if(offset_new != this.offset) {

				// Remove old classes
				this.column_classes_render(obj, object, false);

				// Get current breakpoint
				var breakpoint = this.get_object_meta_value(this.form, 'breakpoint');

				// Update object
				this.offset_set(object, breakpoint, offset_new);

				// Add new classes
				this.column_classes_render(obj, object);

				var object_id = parseInt(obj.attr('data-id'), 10);
				var object_type = this.get_object_type(obj);

				// Render framework sizes in sidebar?
				if(
					($.WS_Form.this.object_data_scratch !== false) &&
					$('#wsf-sidebar-' + object_type + ' .wsf-breakpoint-sizes').length
				) {

					if($.WS_Form.this.object_data_scratch.id == object_id) {

						// Render framework sizes in sidebar
						$('#wsf-sidebar-' + object_type + ' .wsf-breakpoint-sizes').get(0).render();
					}
				}

				// Remember breakpoint
				this.offset = offset_new;
			}
		}
	}

	// Column size - Size - Release
	$.WS_Form.prototype.offset_change_release = function() {

		// Unbind mousemove event
		$(document).off('mouseup').off('mousemove');

		var obj = this.offset_change_obj;

		// Only runs if field resize in progress
		if(this.offset_change_obj !== false) {

			// If field size has chanegd
			if(this.offset != this.offset_old) {

				// Loader on
				this.loader_on();

				// Get object ID
				var api_object_id = parseInt(obj.attr('data-id'), 10);

				// Determine object being resized
				var api_object_type = false;
				var api_params = {};

				// Get current breakpoint
				var breakpoint = this.get_object_meta_value(this.form, 'breakpoint');

				// Section
				if(obj.hasClass('wsf-section')) {

					// Update object (To ensure we overwrite any updates from the API)
					this.offset_set(this.section_data_cache[api_object_id], breakpoint, this.offset);

					api_object_type = 'section';
					api_params = {'section': this.section_data_cache[api_object_id]};
				}

				// Field
				if(obj.hasClass('wsf-field-wrapper')) {

					// Update object (To ensure we overwrite any updates from the API)
					this.offset_set(this.field_data_cache[api_object_id], breakpoint, this.offset);

					api_object_type = 'field';
					api_params = {'field': this.field_data_cache[api_object_id]};
				}

				if(api_object_type === false) { return false; }

				// Add history method
				api_params.history_method = 'put_offset';

				// Call AJAX request
				this.api_call(api_object_type + '/' + api_object_id + '/put/', 'POST', api_params, function(response) {

					// Loader off
					$.WS_Form.this.loader_off();
				});
			}

			// Remove class from field
			obj.removeClass('wsf-offset-change');

			// Remove column helper class
			if($.WS_Form.settings_plugin.helper_columns == 'resize') { $('.wsf-column-helper').removeClass('wsf-column-helper'); }

			// Remove class from body
			$('body').removeClass('wsf-offset-change-body');

			// Reset
			this.offset_change_obj = false;
			this.offset = 0;
		}
	}

	// Column size - Set
	$.WS_Form.prototype.offset_set = function(object, breakpoint, size) {

		// Set breakpoint size meta in object
		this.set_object_meta_value(object, 'breakpoint_offset_' + breakpoint, size.toString());
	}

	// Initialize jQuery UI
	$.WS_Form.prototype.init_ui = function() {

		// jQuery UI Sortable

		// Groups (tabs) sortable
		this.groups_sortable();

		// Sections sortable
		this.sections_sortable();

		// Fields sortable
		this.fields_sortable();

		// Group tabs droppable
		this.group_tabs_droppable();

		// Blank fields
		this.object_blank_update();
	}

	// Keep a sortable's cached positions in sync while its scroll parent auto-scrolls during a drag.
	// jQuery UI Sortable caches item and drop container offsets at drag start and, while auto-scrolling, only refreshes item positions (never the drop container positions). In the layout editor the sortable's scroll parent is #poststuff, so once a section scrolls into view its cached drop-zone offset is still its stale (off-screen) value and the intersection test never matches, making it impossible to drop into. Re-running refreshPositions on each scroll keeps those cached offsets accurate.
	$.WS_Form.prototype.dnd_sortable_refresh = function(sortable_element) {

		// Get the live sortable instance that is performing the drag
		var sortable_instance = $(sortable_element).sortable('instance');

		if(!sortable_instance) { return; }

		// jQuery UI determines the scroll parent at drag start (e.g. #poststuff). Include the window in case the document itself scrolls.
		var scroll_parent = (sortable_instance.scrollParent && sortable_instance.scrollParent.length) ? sortable_instance.scrollParent : $();
		this.dnd_scroll_parent = scroll_parent.add(window);

		// Refresh cached positions on every scroll for the duration of the drag
		this.dnd_scroll_parent.off('scroll.wsf-dnd-refresh').on('scroll.wsf-dnd-refresh', function() {

			sortable_instance.refreshPositions(true);
		});
	}

	// Remove the scroll position refresh handler bound by dnd_sortable_refresh
	$.WS_Form.prototype.dnd_sortable_refresh_remove = function() {

		if(this.dnd_scroll_parent) {

			this.dnd_scroll_parent.off('scroll.wsf-dnd-refresh');
			this.dnd_scroll_parent = null;
		}
	}

	// Make form groups sortable
	$.WS_Form.prototype.groups_sortable = function() {

		// Get wsf-group-tabs
		var obj_group_tabs = $('.wsf-group-tabs');

		// Section - Sortable (Make fields within section sortable)
		obj_group_tabs.sortable({

			cursor:				'move',
			scroll: 			false,
			forceHelperSize:	true,
			placeholder:		'wsf-group-tab-placeholder',
			cancel:				'.wsf-ui-cancel, .wsf-disabled, input[type=text]:not([readonly]), li:not([data-id])',
			items:				'> li:not(.wsf-ui-cancel)',

			start: function (e, ui) {

				// Get object being sorted
				var obj = ui.placeholder;
				var height = ui.helper.height();
				var width = ui.helper.outerWidth();
				var styles = [
					'height: ' + height + 'px',
					'width: ' + width + 'px'
				].join(';');

				// Apply styles
				obj.attr('style', styles);

				// Get next sibling ID (0 = Last or only element in group)
				$.WS_Form.this.next_sibling_id_old = (typeof obj.next().attr('data-id') !== 'undefined') ? obj.next().attr('data-id') : 0;

				// Set dragging
				$.WS_Form.this.dragging = true;
			},

			stop: function(e, ui) {

				// Push field sort index to AJAX
				$.WS_Form.this.group_put_sort_index(ui.item);

				// Set dragging
				$.WS_Form.this.dragging = false;
			}

		}).disableSelection();
	}

	// Make group sections sortable
	$.WS_Form.prototype.sections_sortable = function() {

		// Group - Sortable (Make sections within group sortable)
		$('.wsf-sections').sortable({

			tolerance: 			'pointer',
			forceHelperSize: 	true,
			placeholder: 		'wsf-section-placeholder',
			items: 				'> li',
			cancel: 			'.wsf-section-blank, .wsf-ui-cancel, .wsf-section-label input, input[type=text]:not([readonly]), li:not([data-id])',
			connectWith: 		'.wsf-sections',

			start: function (e, ui) {

				// Commit an open label edit before the tile moves
				$('.wsf-section-label input:focus, .wsf-field-label input:focus').trigger('blur');

				// Get object being sorted
				var obj = ui.placeholder;

				// Build placeholder style
				ui.helper.css('height', 'auto');
				var height = ui.helper.height();
				var margin_left = ui.helper.css('background-size');
				var width = ui.helper.css('max-width');
				var styles = [
					'height: ' + height + 'px',
					'-webkit-box-flex: 0',
					'-ms-flex: 0 0 ' + width,
					'flex: 0 0 ' + width,
					'margin-left: ' + margin_left,
					'max-width: ' + width
				].join(';');

				// Apply style
				obj.attr('style', styles);

				// Refresh positions
				$('.wsf-sections').sortable('refreshPositions');

				// jQuery UI Sortable caches the drop container offsets at drag start and never refreshes them while auto-scrolling, so containers that scroll into view keep their stale (off-screen) offsets and reject drops. Refresh positions whenever the sortable's actual scroll parent scrolls during a drag.
				$.WS_Form.this.dnd_sortable_refresh(e.target);

				// Get next sibling ID (0 = Last or only element in group)
				$.WS_Form.this.next_sibling_id_old = (typeof obj.next().attr('data-id') !== 'undefined') ? obj.next().attr('data-id') : 0;
				$.WS_Form.this.group_id_old = obj.closest('.wsf-group').attr('data-id');

				// Set dragging
				$.WS_Form.this.dragging = true;
			},

			over: function(e, ui) {

				// Blank update
				$.WS_Form.this.object_blank_update();

				// Set helper height
				ui.helper.css('height', 'auto');
				var height = ui.helper.height();
				ui.placeholder.height(height);

				if($.WS_Form.this.dragged_section) {

					$.WS_Form.this.dragged_section_in_group = true;
				}
			},

			out: function(e, ui) {

				// Blank update
				$.WS_Form.this.object_blank_update();

				if($.WS_Form.this.dragged_section) {

					$.WS_Form.this.dragged_section_in_group = false;
				}
			},

			stop: function(e, ui) {

				// Blank update
				$.WS_Form.this.object_blank_update();

				if($.WS_Form.this.dragged_section) {

					// Get height of helper
					var height = $('.wsf-section-inner', $.WS_Form.this.dragged_section).height();

					// Get template title
					var label = $('.wsf-template-title tspan', $.WS_Form.this.dragged_section).html();

					// Render section while it is loaded
					$.WS_Form.this.dragged_section.html('<div class="wsf-section-inner"><div class="wsf-section-label"><input type="text" value="' + $.WS_Form.this.esc_attr(label) + '" readonly></div><div class="wsf-section-type">' + $.WS_Form.this.language('section') + '</div></div>').removeAttr('style');
					$('.wsf-section-inner', $.WS_Form.this.dragged_section).attr('style', 'height:' + height + 'px');

					// Push new section to AJAX
					$.WS_Form.this.template_section_post($.WS_Form.this.dragged_section);

					// Init UI
					$.WS_Form.this.init_ui();

				} else {

					// Push section sort index to AJAX
					$.WS_Form.this.section_put_sort_index(ui.item);
				}

				// Remove scroll position refresh handler
				$.WS_Form.this.dnd_sortable_refresh_remove();

				// Reset section
				$.WS_Form.this.dragging = false;
				$.WS_Form.this.dragged_section = null;
				$.WS_Form.this.dragged_section_in_group = false;
			}

		}).disableSelection();
	}

	// Make section fields sortable
	$.WS_Form.prototype.fields_sortable = function() {

		// Section - Sortable (Make fields within section sortable)
		$('.wsf-fields').sortable({

			tolerance: 			'pointer',
			forceHelperSize: 	true,
			placeholder: 		'wsf-field-placeholder',
			items: 				'> li',
			cancel: 			'.wsf-field-blank, .wsf-ui-cancel, .wsf-field-label input, input[type=text]:not([readonly]), li:not([data-id])',
			connectWith: 		'.wsf-fields',

			start: function (e, ui) {

				// Commit an open label edit before the tile moves
				$('.wsf-section-label input:focus, .wsf-field-label input:focus').trigger('blur');

				// jQuery UI Sortable caches the drop container offsets at drag start and never refreshes them while auto-scrolling, so sections that scroll into view keep their stale (off-screen) offsets and reject drops. Refresh positions whenever the sortable's actual scroll parent scrolls during a drag.
				$.WS_Form.this.dnd_sortable_refresh(e.target);

				if(!$.WS_Form.this.dragged_field) {

					// Get object being sorted
					var obj = ui.placeholder;

					// Build placeholder style
					var height = ui.helper.height();
					var margin_left = ui.helper.css('background-size');
					var width = ui.helper.css('max-width');
					var styles = [
						'height: ' + height + 'px',
						'-webkit-box-flex: 0',
						'-ms-flex: 0 0 ' + width,
						'flex: 0 0 ' + width,
						'margin-left: ' + margin_left,
						'max-width: ' + width
					].join(';');

					// Apply style
					obj.attr('style', styles);

					// Refresh positions
					$('.wsf-fields').sortable('refreshPositions');

					// Get next sibling ID (0 = Last or only element in group)
					$.WS_Form.this.next_sibling_id_old = (typeof obj.next().attr('data-id') !== 'undefined') ? obj.next().attr('data-id') : 0;
					$.WS_Form.this.section_id_old = obj.closest('.wsf-section').attr('data-id');

					// Set dragging
					$.WS_Form.this.dragging = true;
				}
			},

			over: function(e, ui) {

				// Blank update
				$.WS_Form.this.object_blank_update();

				ui.helper.css('height', 'auto');
				var height = ui.helper.height();
				ui.placeholder.height(height);

				if($.WS_Form.this.dragged_field) {

					$.WS_Form.this.dragged_field_in_section = true;

					$.WS_Form.this.dragged_field.width($(ui.placeholder).width());

				} else {

					ui.helper.width($(ui.placeholder).width());
				}
			},

			out: function(e, ui) {

				// Blank update
				$.WS_Form.this.object_blank_update();

				if($.WS_Form.this.dragged_field) {

					$.WS_Form.this.dragged_field_in_section = false;
				}
			},

			stop: function(e, ui) {

				$.WS_Form.this.object_blank_update();

				if($.WS_Form.this.dragged_field) {

					// Remove style so li inherits fields styling
					$.WS_Form.this.dragged_field.removeAttr('style');

					// Push new field to AJAX
					$.WS_Form.this.field_post($.WS_Form.this.dragged_field);

					// Init UI
					$.WS_Form.this.init_ui();

				} else {

					// Push field sort index to AJAX
					$.WS_Form.this.field_put_sort_index(ui.item);
				}

				// Remove scroll position refresh handler
				$.WS_Form.this.dnd_sortable_refresh_remove();

				// Reset dragged_field
				$.WS_Form.this.dragging = false;
				$.WS_Form.this.dragged_field = null;
				$.WS_Form.this.dragged_field_in_section = false;
			}

		}).disableSelection();
	}

	// Make the group tabs droppable so that sections and fields can be dropped into them
	$.WS_Form.prototype.group_tabs_droppable = function() {

		$('.wsf-group-tab').droppable({

			accept: '.wsf-sections li.wsf-section[data-id], .wsf-fields li.wsf-field-wrapper[data-id]',
			hoverClass: 'wsf-group-tab-hover',
			tolerance: 'pointer',
			over: function(e, ui) {

				// Show tab
				$('a', e.target).trigger('click');

				// Move helper to current group
				if(ui.helper.hasClass('wsf-section')) {

					var ul_dummy_selector = '.wsf-sections';
				}
				if(ui.helper.hasClass('wsf-field-wrapper')) {

					var ul_dummy_selector = '.wsf-fields';
				}

				if(typeof ul_dummy_selector !== 'undefined') {

					// Append to appropriate dummy UL container
					var ul_dummy = $($(this).find('a').attr('href')).find(ul_dummy_selector).first();
					ui.draggable.appendTo(ul_dummy).show();

					// Refresh positions
					$('.wsf-sections').sortable('refreshPositions');
					$('.wsf-fields').sortable('refreshPositions');
				}
			}
		});
	}

	// Get SVG
	$.WS_Form.prototype.svg = function(id) {

		return (typeof $.WS_Form.settings_form.icons[id] !== 'undefined') ? $.WS_Form.settings_form.icons[id] : $.WS_Form.settings_form.icons.default;
	}

	// Detect framework
	$.WS_Form.prototype.framework_detect = function(success_callback, error_callback) {

		this.api_call('helper/framework-detect/', 'POST', false, function(response) {

			var framework = {'type': response.data.type, 'name': response.data.framework.name};
			success_callback(framework);

		}, error_callback);
	}


	// Template - Form
	$.WS_Form.prototype.template_form = function() {

		this.form_id = 0;

		var template_add_obj = $('#wsf-wrapper > #wsf-template-add');

		// Populate action templates for a panel (if needed)
		var template_form_panel_populate = function(panel_obj) {

			if(!panel_obj || !panel_obj.length) { return; }

			var action_populated = panel_obj.attr('data-populated');
			if(action_populated === 'true') { return; }

			var action_id = panel_obj.attr('data-action-id');
			if(!action_id) { return; }

			$.WS_Form.this.template_form_populate(action_id);
		};

		// Tabs (Run initially to avoid jolt in tabs)
		template_add_obj.tabs({

			activate: function(e, ui) {

				var new_panel = ui.newPanel;

				// Integrations primary: populate the active integration section
				if(new_panel.is('#wsf_template_integrations')) {

					var integration_panel = $('.wsf-template-add-integration-panel:visible', new_panel);
					if(!integration_panel.length) {

						integration_panel = $('.wsf-template-add-integration-panel', new_panel).first().show();
					}

					template_form_panel_populate(integration_panel);
					return;
				}

				template_form_panel_populate(new_panel);
			}
		});

		// Integrations secondary section links
		template_add_obj.on('click', '[data-wsf-template-integration-section]', function(e) {

			// Reload control handles its own click
			if($(e.target).closest('[data-action="wsf-api-reload"]').length) {

				e.preventDefault();
				return;
			}

			e.preventDefault();

			var section_link = $(this);
			var panel_id = section_link.attr('href');
			var integration_panel = $(panel_id, '#wsf_template_integrations');
			if(!integration_panel.length) { return; }

			$('[data-wsf-template-integration-section]', '#wsf_template_integrations').removeClass('wsf-settings-section-item-active');
			section_link.addClass('wsf-settings-section-item-active');

			$('.wsf-template-add-integration-panel', '#wsf_template_integrations').hide();
			integration_panel.show();

			template_form_panel_populate(integration_panel);
		});

		// Click event - Add blank
		$('[data-action="wsf-add-blank"]').on('click', function(e) {

			e.preventDefault();

			// Scroll to top of page
			$(window).scrollTop(0);

			// Show loading message (Avoids double clicks)
			$.WS_Form.this.template_form_loading_on();

			$('#ws-form-action').val('wsf-add-blank');
			$('#ws-form-action-do').trigger('submit');
		});

		// Click event - Add from template
		$('li:not(.wsf-pro-required) [data-action="wsf-add-template"]').on('click', function() {

			// Scroll to top of page
			$(window).scrollTop(0);

			// Show loading message (Avoids double clicks)
			$.WS_Form.this.template_form_loading_on();

			var id = $(this).attr('data-id');

			$('#ws-form-action').val('wsf-add-template');
			$('#ws-form-id').val(id);
			$('#ws-form-action-do').trigger('submit');
		});

		// Modal - Template add
		this.template_add_modal = new WS_Form_Modal({

			id: 'wsf-template-add-modal',
			on_action: function(action, button_obj, e) {

				if(action !== 'wsf-template-add-modal-submit') { return; }

				e.preventDefault();

				// Scroll to top of page
				$(window).scrollTop(0);

				// Close modal
				$.WS_Form.this.template_form_add_modal_close();

				// Show loading message (Avoids double clicks)
				$.WS_Form.this.template_form_loading_on();

				// Set values
				$('#ws-form-id').val(button_obj.attr('data-id'));
				$('#ws-form-action').val(button_obj.attr('data-submit-action'));
				$('#ws-form-action-id').val(button_obj.attr('data-action-id'));
				$('#ws-form-list-id').val(button_obj.attr('data-list-id'));

				// Remove old pass through fields
				$('#ws-form-action-do [data-form-add-modal-pass-through]').remove();

				// Pass through modal fields. Set values in the DOM so quotes are kept.
				var form_fields = $('input, select, textarea', '#wsf-template-add-modal-form');
				form_fields.each(function() {

					var pass_through = $('<input type="hidden" data-form-add-modal-pass-through />');
					pass_through.attr('name', $(this).attr('name'));
					pass_through.val($(this).val());

					$('#ws-form-action-do').append(pass_through);
				});

				// Submit
				$('#ws-form-action-do').trigger('submit');
			}
		});

		// Open modal - List sub
		$(document).on('click', '[data-action="wsf-modal-form"]', function(e) {

			e.preventDefault();

			// Get modal form
			var modal_form = $(this).attr('data-modal-form');

			// Legacy fallback
			if(typeof modal_form === 'undefined') {

				// Get list sub label
				var list_sub_modal_label_div = $(this).closest('[data-action-template-add-modal-label]');
				var template_add_modal_label = list_sub_modal_label_div ? list_sub_modal_label_div.attr('data-action-template-add-modal-label') : $(this).attr('data-label');

				modal_form = {

					'label' : template_add_modal_label,
					'action' : 'wsf-add-action',
					'fields' : [

						{
							'id'		: 'wsf-list-sub-id',
							'name'		: 'list_sub_id',
							'type'		: 'select',
							'required'	: true
						}
					],
					'get_list_subs' : true
				};

			} else {

				modal_form = JSON.parse(modal_form);
			}

			// Setup buttons
			var modal_button = modal_form.button;
			var create_button_obj = $.WS_Form.this.template_add_modal.primary_button_obj();

			if(modal_button && modal_button.url) {

				// Link button (e.g. shown when prerequisites must be configured before a form can be created)

				// Hide create button
				create_button_obj.hide();

				// Build link button if it does not exist yet
				if(!$('#wsf-modal-buttons-link').length) {

					$('#wsf-modal-buttons-create').append('<div id="wsf-modal-buttons-link"><a class="button button-primary"></a></div>');
				}

				// Configure and show link button
				$('#wsf-modal-buttons-link a').attr('href', modal_button.url).text(modal_button.label);
				$('#wsf-modal-buttons-link').show();

			} else {

				// Hide link button (if previously shown)
				$('#wsf-modal-buttons-link').hide();

				// Show create button
				create_button_obj.show();

				// Template ID
				create_button_obj.attr('data-id', $(this).attr('data-id'));

				// Action
				create_button_obj.attr('data-submit-action', modal_form.action);

				// Action ID
				create_button_obj.attr('data-action-id', $(this).attr('data-action-id'));

				// List ID
				create_button_obj.attr('data-list-id', $(this).attr('data-list-id'));

				// Disable create button
				create_button_obj.prop('disabled', true);
			}

			// Generate form
			var fields = modal_form.fields;

			var form_html = '';

			// Intro text
			if(modal_form.intro) {

				form_html += '<div class="wsf-template-add-modal-intro">' + modal_form.intro + '</div>';
			}

			for(var field_index in fields) {

				if(!fields.hasOwnProperty(field_index)) { continue; }

				var field = fields[field_index];

				form_html += '<div class="wsf-template-add-modal-field-wrapper">';

				if(field.label) {

					form_html += '<label for="' + $.WS_Form.this.esc_attr(field.id) + '">' + field.label + '</label>';
				}

				var field_attributes = ' id="' + $.WS_Form.this.esc_attr(field.id)+ '" name="' + $.WS_Form.this.esc_attr(field.name) + '"';

				if(field.required) {

					field_attributes += ' required';
				}

				if(field.placeholder) {

					field_attributes += ' placeholder="' + $.WS_Form.this.esc_attr(field.placeholder) + '"';
				}

				switch(field.type) {

					case 'select' :

						form_html += '<select' + field_attributes + '></select>';
						break;

					case 'textarea' :

						form_html += '<textarea' + field_attributes + '></textarea>';
						break;
				}

				form_html += '</div>';
			}

			// Set modal title and form
			$.WS_Form.this.template_add_modal.set_title(modal_form.label, true);
			$('#wsf-template-add-modal-form').html(form_html);

			// Show modal
			$.WS_Form.this.template_add_modal.open();

			// Get form fields
			var form_fields = $('input, select, textarea', '#wsf-template-add-modal-form');

			// Validation
			form_fields.on('change input', function() {

				create_button_obj.prop('disabled', !$(this).closest('form')[0].checkValidity());
			});

			// Focus
			form_fields.first().trigger('focus');

			// Post populate
			if(modal_form.get_list_subs) {

				// Get action and list ID
				var action_id = $(this).attr('data-action-id');
				var list_id = $(this).attr('data-list-id');

				// Get API call path
				var api_call_path = $.WS_Form.this.action_api_method_path(action_id, 'list_subs_fetch', list_id);

				// Clear select
				$('#wsf-list-sub-id').empty().append($("<option />").val('').text($.WS_Form.this.language('list_subs_call')));

				// Make API call
				$.WS_Form.this.api_call(api_call_path, 'GET', false, function(response) {

					if(response.error) {

						$.WS_Form.this.loader_off();

						// Hide modal
						$.WS_Form.this.template_form_add_modal_close();

						// Throw error
						$.WS_Form.this.error('error_action_list_sub_get');

						return;
					}

					// Populate select
					$('#wsf-list-sub-id').empty().append($("<option />").val('').text($.WS_Form.this.language('list_subs_select')));

					var list_subs = response.data;

					for(var list_sub_index in list_subs) {

						if(!list_subs.hasOwnProperty(list_sub_index)) { continue; }

						var list_sub = list_subs[list_sub_index];

						$('#wsf-list-sub-id').append($("<option />").val(list_sub.id).text(list_sub.label));
					}

					$.WS_Form.this.loader_off();
				});
			}
		});

		// Action API method events
		this.api_reload_init(template_add_obj, function(obj, action_id, action_api_method) {

			switch(action_api_method) {

				case 'lists_fetch' :

					// Force re-populate after lists refresh
					$('#wsf_template_category_' + action_id).removeAttr('data-populated');
					$.WS_Form.this.template_form_populate(action_id);
					break;
			}

		}, null, false)

		// Form upload — viewport-fixed drop zone
		this.object_upload_dropzone_init({

			object: null,
			success_callback: function(response) {

				var form_id = parseInt(response.data.id, 10);

				if(form_id) {

					location.href = 'admin.php?page=ws-form-edit&id=' + form_id;
				}
			}
		});

		// Get configuration
		this.get_configuration(function() {

			$.WS_Form.this.loader_off();
		});
	}

	// Close modal
	$.WS_Form.prototype.template_form_add_modal_close = function() {

		if(this.template_add_modal) {

			this.template_add_modal.close();
		}
	}

	// Template - Show loading div
	$.WS_Form.prototype.template_form_loading_on = function(action_id) {

		$('#wsf-template-add-loading').show();
	}

	// Templates - Populate
	$.WS_Form.prototype.template_form_populate = function(action_id) {

		// Loader on
		$.WS_Form.this.loader_on();

		// Populate templates
		var template_templates_obj = $('#wsf_template_category_' + action_id + ' ul.wsf-templates');

		// Get templates
		$.WS_Form.this.api_call('template/action/' + action_id, 'GET', [], function(response) {

			if(response.error) {

				// Loader off
				$.WS_Form.this.loader_off();
				return;
			}

			var templates = response.data;

			var template_content = '';
			var template_count = 0;

			for(var template_index in templates) {

				if(!templates.hasOwnProperty(template_index)) { continue; }

				var template = templates[template_index];

				var template_id = template.id;
				var template_label = template.label;
				var template_svg = template.svg;
				var template_list_sub = (typeof template.list_sub !== 'undefined') ? template.list_sub : false;
				var template_data_action = template_list_sub ? 'wsf-modal-form' : 'wsf-add-template-action';

				template_content += '<li><div class="wsf-template" data-action-id="' + $.WS_Form.this.esc_attr(action_id) + '" data-list-id="' + $.WS_Form.this.esc_attr(template_id) + '" title="' + $.WS_Form.this.esc_attr(template_label) + '">';
				template_content += template_svg;
				template_content += '<div class="wsf-template-actions">';
				template_content += '<button class="wsf-button wsf-button-primary wsf-button-full" data-action="' + $.WS_Form.this.esc_attr(template_data_action) + '" data-action-id="' + $.WS_Form.this.esc_attr(action_id) + '" data-list-id="' + $.WS_Form.this.esc_attr(template_id) + '">' + ws_form_settings_language_form_add_create + '</button>';
				template_content += '</div>';
				template_content += '</div>';
				template_content += '</li>';

				template_count++;
			}

			if(template_count > 0) {

				// Delete templates (2nd li onwards)				
				$('li:not(:first-child)', template_templates_obj).remove();

				// Populate templates
				template_templates_obj.append(template_content);
			}

			// Mark as populated so AJAX is not called again
			$('#wsf_template_category_' + action_id).attr('data-populated', 'true');

			// Click event - Add from action
			$('[data-action="wsf-add-template-action"]', template_templates_obj).on('click', function() {

				// Show loading message (Avoids double clicks)
				$.WS_Form.this.template_form_loading_on();

				var action_id = $(this).attr('data-action-id');
				var list_id = $(this).attr('data-list-id');

				$('#ws-form-action').val('wsf-add-action');
				$('#ws-form-action-id').val(action_id);
				$('#ws-form-list-id').val(list_id);
				$('#ws-form-action-do').trigger('submit');
			})

			// Loader off
			$.WS_Form.this.loader_off();
		});
	}

	$.WS_Form.prototype.template_api_response = function(response) {

		if(typeof response.data !== 'undefined') {

			$.WS_Form.templates_section = response.data;

			$.WS_Form.this.sidebar_section_select_init();
		}
	}

	// Template - Style
	$.WS_Form.prototype.template_style = function() {

		// Tabs (Run initially to avoid jolt in tabs)
		$('#wsf-template-add').tabs({

			activate: function(e, ui) {

				var action_populated = ui.newPanel.attr('data-populated');
				if(action_populated === 'true') { return; }

				var action_id = ui.newPanel.attr('data-action-id');
				if(action_id === undefined) { return; }
			}
		});

		// Click event - Add from template
		$('li:not(.wsf-pro-required) [data-action="wsf-add-template"]').on('click', function() {

			// Scroll to top of page
			$(window).scrollTop(0);

			// Show loading message (Avoids double clicks)
			$.WS_Form.this.template_style_loading_on();

			var id = $(this).attr('data-id');

			$('#ws-style-action').val('wsf-add-template');
			$('#ws-style-id').val(id);
			$('#ws-style-action-do').trigger('submit');
		});

		// Get configuration
		this.get_configuration(function() {

			$.WS_Form.this.loader_off();
		});
	}

	// Template - Show loading div
	$.WS_Form.prototype.template_style_loading_on = function(action_id) {

		$('#wsf-template-add-loading').show();
	}

	// Viewport-fixed import drop zone (Forms / Styles / Add Form / Layout editor)
	// Top: under header when visible, else top of content column. Bottom: viewport bottom.
	$.WS_Form.prototype.object_upload_dropzone_init = function(config) {

		if(typeof config === 'undefined') { config = {}; }

		var object = (typeof config.object !== 'undefined') ? config.object : null;
		var success_callback = (typeof config.success_callback === 'function') ? config.success_callback : function() { location.reload(); };
		var button_selector = (typeof config.button_selector !== 'undefined') ? config.button_selector : '[data-action-button="wsf-form-upload"]';
		var show_confirm = (typeof config.show_confirm !== 'undefined') ? config.show_confirm : false;
		var layout_editor = (typeof config.layout_editor !== 'undefined') ? config.layout_editor : false;
		var bind_file_input = (typeof config.bind_file_input !== 'undefined') ? config.bind_file_input : true;
		var drag_enter_el = (typeof config.drag_enter_el !== 'undefined') ? config.drag_enter_el : '#wsf-wrapper';
		// List imports reload. Keep the overlay up until the new page paints.
		var reset_on_success = (typeof config.reset_on_success !== 'undefined') ? config.reset_on_success : false;

		var dropzone_obj = $('#wsf-object-upload-dropzone');
		var upload_window = $('.wsf-object-upload-json-window', dropzone_obj);
		var drag_enter_obj = $(drag_enter_el);

		if(!dropzone_obj.length || !upload_window.length) { return; }

		// Detach from page flow so position:fixed is always viewport-relative
		if(!dropzone_obj.parent().is('body')) {

			dropzone_obj.appendTo(document.body);
		}

		var upload_reset = function() {

			$('.wsf-object-upload-intro', upload_window).show();
			$('.wsf-uploads', upload_window).empty();
			upload_window.hide();
		};

		var success_wrapped = function(response) {

			if(typeof success_callback === 'function') { success_callback(response); }

			if(reset_on_success) { upload_reset(); }
		};

		var apply_viewport_box = function(top, left, width) {

			top = Math.max(0, top);
			width = Math.max(0, width);

			// Explicit viewport height — never stretch to page/document bottom
			var height = Math.max(0, window.innerHeight - top);

			dropzone_obj.css({
				position: 'fixed',
				top: top + 'px',
				left: left + 'px',
				width: width + 'px',
				height: height + 'px',
				right: 'auto',
				bottom: 'auto'
			});
		};

		var position_dropzone = function() {

			var header_el = document.getElementById('wsf-admin-header');

			if(layout_editor) {

				var layout_el = document.getElementById('wsf-layout-editor');
				var sidebars_el = document.getElementById('wsf-sidebars');

				if(!layout_el) { return; }

				var layout_rect = layout_el.getBoundingClientRect();
				var header_bottom = header_el ? header_el.getBoundingClientRect().bottom : layout_rect.top;

				// Under header while visible; otherwise top of layout editor (below admin bar)
				var top = Math.max(header_bottom, layout_rect.top);
				var left = layout_rect.left;
				var right = layout_rect.right;

				// End at sidebar rail (desktop). Closed / mobile overlay → full layout width.
				if(
					sidebars_el &&
					!sidebars_el.classList.contains('wsf-sidebars-closed') &&
					(window.getComputedStyle(sidebars_el).display !== 'none') &&
					(window.matchMedia('(min-width: 783px)').matches)
				) {

					right = Math.min(right, sidebars_el.getBoundingClientRect().left);
				}

				apply_viewport_box(top, left, right - left);

				return;
			}

			var wpcontent_el = document.getElementById('wpcontent');
			var wrapper_el = document.getElementById('wsf-wrapper');

			if(!wpcontent_el || !wrapper_el) { return; }

			var wpcontent_rect = wpcontent_el.getBoundingClientRect();
			var wrapper_rect = wrapper_el.getBoundingClientRect();
			var header_bottom = header_el ? header_el.getBoundingClientRect().bottom : wpcontent_rect.top;

			// Under header while it intersects the content column; otherwise flush to #wpcontent top
			var top = Math.max(header_bottom, wpcontent_rect.top);

			apply_viewport_box(top, wrapper_rect.left, wrapper_rect.width);
		};

		// Expose for file-input path (layout editor form import)
		dropzone_obj.data('wsf-dropzone-position', position_dropzone);

		$(window).off('scroll.wsf_object_upload_dropzone resize.wsf_object_upload_dropzone');
		$(window).on('scroll.wsf_object_upload_dropzone resize.wsf_object_upload_dropzone', position_dropzone);

		// Layout editor scrolls inside #wsf-layout-editor
		$('#wsf-layout-editor').off('scroll.wsf_object_upload_dropzone');
		if(layout_editor) {

			$('#wsf-layout-editor').on('scroll.wsf_object_upload_dropzone', position_dropzone);
		}

		// WP admin menu fold/unfold / sidebar expand changes content width
		if(typeof MutationObserver !== 'undefined') {

			var body_el = document.body;

			if(
				body_el &&
				(typeof dropzone_obj.data('wsf-dropzone-menu-observer') === 'undefined')
			) {

				var menu_observer = new MutationObserver(function() {

					position_dropzone();
				});

				menu_observer.observe(body_el, { attributes: true, attributeFilter: ['class'] });

				var sidebars_el = document.getElementById('wsf-sidebars');
				if(sidebars_el) {

					menu_observer.observe(sidebars_el, { attributes: true, attributeFilter: ['class', 'style'] });
				}

				dropzone_obj.data('wsf-dropzone-menu-observer', true);
			}
		}

		position_dropzone();

		// Drag enter (content area)
		drag_enter_obj.off('dragenter.wsf_object_upload_dropzone').on('dragenter.wsf_object_upload_dropzone', function (e) {

			e.stopPropagation();
			e.preventDefault();

			if(!$.WS_Form.this.drag_is_file(e)) { return; }

			// Do not interrupt an in-progress upload
			if($('.wsf-uploads', upload_window).children().length) { return; }

			position_dropzone();
			$('.wsf-object-upload-intro', upload_window).show();
			upload_window.show();
		});

		// Drag over
		upload_window.off('dragover.wsf_object_upload_dropzone').on('dragover.wsf_object_upload_dropzone', function (e) {

			e.stopPropagation();
			e.preventDefault();
		});

		// Drop
		upload_window.off('drop.wsf_object_upload_dropzone').on('drop.wsf_object_upload_dropzone', function (e) {

			e.preventDefault();

			var files = e.originalEvent.dataTransfer.files;

			$.WS_Form.this.object_upload_json(files, $(this), object, success_wrapped, upload_reset, show_confirm);
		});

		// Drag leave
		upload_window.off('dragleave.wsf_object_upload_dropzone').on('dragleave.wsf_object_upload_dropzone', function (e) {

			// Keep overlay visible while uploading
			if($('.wsf-uploads', upload_window).children().length) { return; }

			upload_window.hide();
		});

		// Upload button (list / add pages)
		if(button_selector) {

			$(button_selector).off('click.wsf_object_upload_dropzone').on('click.wsf_object_upload_dropzone', function(e) {

				$('#wsf-object-upload-file').val('').trigger('click');
			});
		}

		if(bind_file_input) {

			$('#wsf-object-upload-file').off('change.wsf_object_upload_dropzone').on('change.wsf_object_upload_dropzone', function() {

				var files = $('#wsf-object-upload-file').prop('files');

				if(files.length > 0) {

					position_dropzone();
					$('.wsf-object-upload-intro', upload_window).show();
					$('.wsf-uploads', upload_window).empty();
					upload_window.show();
					$.WS_Form.this.object_upload_json(files, upload_window, object, success_wrapped, upload_reset, show_confirm);
				}
			});
		}
	}

	// WP List Table - Form
	$.WS_Form.prototype.wp_list_table_form = function() {

		this.form_id = 0;

		var form_list_table_obj = $('#wsf-form-list-table');

		// Form actions
		$('[data-action]:not([data-action="wsf-clipboard"])', form_list_table_obj).on('click', function() {

			$('#wsf-action').val($(this).attr('data-action'));
			$('#wsf-id').val($(this).attr('data-id'));
			$('#wsf-action-do').trigger('submit');
		});

		// Form upload — viewport-fixed drop zone
		this.object_upload_dropzone_init({

			object: null,
			success_callback: function() {

				// Imported forms are unfiled. All Forms shows them when folders exist.
				if($('#wsf-form-folders').length) {

					var url = new URL(window.location.href);

					if(url.searchParams.get('ws-form-folder') !== 'all') {

						url.searchParams.set('ws-form-folder', 'all');
						url.searchParams.delete('paged');
						window.location.href = url.toString();
						return;
					}
				}

				location.reload();
			}
		});

		// Toggle status
		$('[data-action-ajax="wsf-form-status"]', form_list_table_obj).on('click', function() {

			var checkbox_switch = $(this);

			var form_id = $(this).attr('data-id');
			var status = $(this).is(':checked');

			// Loader on
			$.WS_Form.this.loader_on();

			var status_label_obj = $('#wsf-status-' + form_id + '-label');

			if(status) {

				// Set title
				status_label_obj.attr('title', $.WS_Form.this.language('publish'))

				// Publish
				$.WS_Form.this.api_call('form/' + form_id + '/publish/', 'POST', false, function(response) {

					// Loader off
					$.WS_Form.this.loader_off();
				});

			} else {

				// Set title
				status_label_obj.attr('title', $.WS_Form.this.language('draft'));

				// Remove publish pending
				checkbox_switch.removeClass('wsf-switch-warning');
				$('.post-state-publish-pending', checkbox_switch.closest('tr')).remove();

				// Draft
				$.WS_Form.this.api_call('form/' + form_id + '/draft/', 'POST', false, function(response) {

					// Loader off
					$.WS_Form.this.loader_off();
				});
			}
		});

		this.form_lock_list_init(form_list_table_obj);

		// Prevent default on server side functions (Stops page jumping)
		$('[data-action="wsf-clone"], [data-action="wsf-delete"], [data-action="wsf-export"]', form_list_table_obj).on('click', function(e) {

			e.preventDefault();
		});

		// Folders
		this.form_folders_init();

		// Bulk move: one action, then pick the folder
		var ws_this = this;

		form_list_table_obj.on('click', '#doaction, #doaction2', function(e) {

			var select_name = (this.id === 'doaction2') ? 'action2' : 'action';
			if($('select[name="' + select_name + '"]', form_list_table_obj).val() !== 'wsf-bulk-folder') { return; }

			e.preventDefault();

			var source = $('#wsf-bulk-folder-source');
			if(!source.length) { return; }
			if(!$('input[name="bulk-ids[]"]:checked', form_list_table_obj).length) { return; }

			var options = source.html().replace(/\n/g, '');
			if(!options) { return; }

			ws_this.confirm_modal(

				'<label for="wsf-bulk-folder">' + ws_this.language('form_folder_label') + '</label><select id="wsf-bulk-folder" class="wsf-bulk-folder-select">' + options + '</select>',

				function() {

					var folder_id = $('#wsf-confirm-modal .wsf-bulk-folder-select').val();
					if(folder_id === undefined || folder_id === '') { return; }

					var input = $('#wsf-bulk-folder-id', form_list_table_obj);
					if(!input.length) {

						form_list_table_obj.append('<input type="hidden" id="wsf-bulk-folder-id" name="folder_id" />');
						input = $('#wsf-bulk-folder-id', form_list_table_obj);
					}

					input.val(folder_id);
					form_list_table_obj.trigger('submit');
				},

				{
					title: ws_this.language('form_folder_move'),
					confirm_label: ws_this.language('form_folder_move_button'),
					html: true
				}
			);

			setTimeout(function() {

				$('#wsf-confirm-modal .wsf-bulk-folder-select').trigger('focus');

			}, 0);
		});

		// Get form locations
		$('[data-action-ajax="wsf-form-locate"]', form_list_table_obj).on('click', function(e) {

			e.preventDefault();

			// Remember button object
			var location_button_obj = $(this);

			// Blur link so hover does not get stuck
			location_button_obj.trigger('blur');

			// Get form ID
			var form_id = $(this).attr('data-id');

			// Loader on
			$.WS_Form.this.loader_on();

			// Get locations
			$.WS_Form.this.api_call('form/' + form_id + '/locations/', 'GET', false, function(response) {

				// Loader off
				$.WS_Form.this.loader_off();

				var form_location_array = [];

				if(typeof response[form_id] !== 'undefined') {

					// Render each location the form was found
					for(var form_location_id in response[form_id]) {

						if(!response[form_id].hasOwnProperty(form_location_id)) { continue; }

						var form_location = response[form_id][form_location_id];
						var form_location_id = form_location.id;
						var form_location_type = form_location.type;
						var form_location_type_name = form_location.type_name;
						var form_location_title = form_location.title;

						switch(form_location.type) {

							case 'widget' :

								form_location_array.push($.WS_Form.this.esc_html(form_location_type_name) + ': ' + '<a href="widgets.php">' + $.WS_Form.this.esc_html(form_location_title) + '</a>');
								break;

							default :

								form_location_array.push($.WS_Form.this.esc_html(form_location_type_name) + ': ' + '<a href="post.php?post=' + form_location_id + '&post_type=' + form_location_type + '&action=edit">' + $.WS_Form.this.esc_html(form_location_title) + '</a>');
								break;
						}
					}
				}

				if(form_location_array.length == 0) {

					var location_html = '<div class="wsf-helper">' + $.WS_Form.this.language('form_location_not_found') + '</div>';

				} else {

					var location_html = '<div class="wsf-helper">' + $.WS_Form.this.language('form_location_found', '<span class="ws-form-location">' + form_location_array.join(', </span><span class="wsf-form-location">'), false) + '</div>';
				}

				var row_actions_obj = location_button_obj.closest('.row-actions');
				var td_obj = location_button_obj.closest('td');
				var form_locations_obj = $('.wsf-form-locations', td_obj);

				if(form_locations_obj.length) {

					form_locations_obj.html(location_html);

				} else {

					row_actions_obj.before('<div class="wsf-form-locations">' + location_html + '</div>');
				}
			});
		});

		this.clipboard(form_list_table_obj, 'shortcode_copied', 'table');

		// Get configuration
		this.get_configuration(function() {

			$.WS_Form.this.loader_off();
		});
	}

	// Form folders
	$.WS_Form.prototype.form_folders_init = function() {

		var ws_this = this;

		if(!$('#wsf-action-do').length) { return; }

		var list_obj = $('#wsf-form-list-table');

		// Name
		var folder_name_modal = function(title, confirm_label, current, callback) {

			ws_this.confirm_modal(

				'<label for="wsf-folder-name">' + ws_this.language('form_folder_name') + '</label><input id="wsf-folder-name" type="text" class="regular-text" value="' + ws_this.esc_attr(current) + '" />',

				function() {

					var label = $('#wsf-folder-name').val();
					if(typeof label !== 'string') { label = ''; }
					label = label.trim();
					if(label === '') { return; }
					callback(label);
				},

				{
					title: title,
					confirm_label: confirm_label,
					html: true
				}
			);

			setTimeout(function() {

				var input = $('#wsf-folder-name');
				input.trigger('focus').trigger('select');
				input.on('keydown', function(e) {

					if(e.keyCode === 13) {

						e.preventDefault();
						$('#wsf-confirm-modal [data-action="wsf-confirm"]').trigger('click');
					}
				});

			}, 0);
		};

		var folder_submit = function(action, id, label, parent_id) {

			$('#wsf-action').val(action);
			$('#wsf-id').val(id);
			$('#wsf-folder-label').val(label);
			$('#wsf-folder-parent-id').val(parent_id);
			$('#wsf-action-do').trigger('submit');
		};

		$('#wsf-wrapper').on('click', '[data-action="wsf-folder-add"]', function(e) {

			e.preventDefault();

			var parent_id = $(this).attr('data-parent-id');
			var title = (parent_id && (parent_id !== '0')) ? ws_this.language('form_folder_sub') : ws_this.language('form_folder_new');

			folder_name_modal(title, ws_this.language('form_folder_add'), '', function(label) {

				folder_submit('wsf-folder-add', '', label, parent_id);
			});
		});

		var folders_obj = $('#wsf-form-folders');
		if(!folders_obj.length) { return; }

		var folder_row_suppress_click = false;

		// Row is the hit target. The link inside it does not receive the pointer.
		var folder_row_open = function(row, e) {

			if($(e.target).closest('.wsf-form-folder-actions, .wsf-form-folder-handle, a.wsf-form-folder').length) { return; }

			var link = $('a.wsf-form-folder', row).get(0);
			if(!link || !link.href) { return; }

			if(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (e.button === 1)) {

				window.open(link.href);
				return;
			}

			window.location.href = link.href;
		};

		folders_obj.on('click', '.wsf-form-folder-row', function(e) {

			if(folder_row_suppress_click) {

				folder_row_suppress_click = false;
				return;
			}

			folder_row_open(this, e);
		});

		folders_obj.on('auxclick', '.wsf-form-folder-row', function(e) {

			if(e.button !== 1) { return; }

			e.preventDefault();
			folder_row_open(this, e);
		});

		folders_obj.on('click', '[data-action="wsf-folder-rename"]', function(e) {

			e.preventDefault();

			var button = $(this);

			folder_name_modal(ws_this.language('form_folder_rename'), ws_this.language('save'), button.attr('data-label'), function(label) {

				folder_submit('wsf-folder-rename', button.attr('data-id'), label, '');
			});
		});

		folders_obj.on('click', '[data-action="wsf-folder-delete"]', function(e) {

			e.preventDefault();

			var button = $(this);
			var parent_id = button.attr('data-parent-id');
			var is_subfolder = (parent_id && (parent_id !== '0'));
			var title = is_subfolder ? ws_this.language('form_folder_delete_sub') : ws_this.language('form_folder_delete');
			var message = (button.attr('data-has-children') === '1') ? ws_this.language('form_folder_delete_children') : (is_subfolder ? ws_this.language('form_folder_delete_subfolder') : ws_this.language('form_folder_delete_root'));

			ws_this.confirm_modal(message, function() {

				folder_submit('wsf-folder-delete', button.attr('data-id'), '', '');

			}, {
				title: title,
				confirm_label: ws_this.language('delete'),
				confirm_button_class: 'wsf-button-danger'
			});
		});

		// Drag a form row onto a folder. Ghost is the form name, not the row.
		if(folders_obj.attr('data-can-edit') === '1') {

		var rows = $('tbody tr', list_obj).has('input[name="bulk-ids[]"]');
		rows.attr('draggable', 'true');
		$('a, button, input, label, .wsf-form-drag', rows).attr('draggable', 'false');

		rows.on('dragstart', function(e) {

			var row = $(this);
			var checkbox = $('input[name="bulk-ids[]"]', row);
			var form_id = checkbox.val();
			var ids = [];

			if(checkbox.is(':checked')) {

				$('input[name="bulk-ids[]"]:checked', list_obj).each(function() {

					ids.push($(this).val());
				});

			} else if(form_id) {

				ids.push(form_id);
			}

			if(!ids.length || !e.originalEvent.dataTransfer) {

				e.preventDefault();
				return;
			}

			$.WS_Form.form_folder_drag = true;

			var transfer = e.originalEvent.dataTransfer;
			transfer.setData('text/plain', ids.join(','));
			transfer.effectAllowed = 'move';

			if(transfer.setDragImage) {

				var ghost = document.createElement('div');
				ghost.className = 'wsf-form-drag-ghost';
				ghost.textContent = $('.wsf-form-drag', row).text().trim();
				document.body.appendChild(ghost);
				transfer.setDragImage(ghost, 8, 8);
				window.setTimeout(function() { ghost.remove(); }, 0);
			}
		});

		var folders_el = folders_obj.get(0);

		var folder_from_event = function(e) {

			var el = e.target;
			if(!el || !el.closest) { return null; }
			var folder = el.closest('[data-folder-id]');
			if(!folder || !folders_el.contains(folder)) { return null; }

			// Row and its link both have data-folder-id; highlight the row
			var row = folder.closest('.wsf-form-folder-row');
			if(row && folders_el.contains(row)) { folder = row; }

			return folder;
		};

		var clear_drop = function() {

			folders_obj.find('.wsf-form-folder-drop').removeClass('wsf-form-folder-drop');
		};

		folders_el.addEventListener('dragover', function(e) {

			if(!$.WS_Form.form_folder_drag) { return; }

			var folder = folder_from_event(e);
			if(!folder) {

				clear_drop();
				return;
			}

			e.preventDefault();
			if(e.dataTransfer) { e.dataTransfer.dropEffect = 'move'; }

			if(!folder.classList.contains('wsf-form-folder-drop')) {

				clear_drop();
				folder.classList.add('wsf-form-folder-drop');
			}

		}, true);

		folders_el.addEventListener('drop', function(e) {

			if(!$.WS_Form.form_folder_drag) { return; }

			var folder = folder_from_event(e);
			if(!folder) { return; }

			e.preventDefault();
			clear_drop();
			$.WS_Form.form_folder_drag = false;
			folder_row_suppress_click = true;

			var raw = '';
			try { raw = e.dataTransfer.getData('text/plain'); } catch(err) { raw = ''; }
			raw = raw.trim();
			if(!/^[0-9]+(,[0-9]+)*$/.test(raw)) { return; }

			ws_this.api_call('form/folder/assign/', 'POST', {

				form_ids: raw,
				folder_id: folder.getAttribute('data-folder-id')

			}, function() {

				window.location.reload();

			}, function() {

				ws_this.loader_off();
			});

		}, true);

		$(document).on('dragend.formFolders', function() {

			$.WS_Form.form_folder_drag = false;
			clear_drop();
		});

		// Reorder folders. Subfolders move with the row. Indent sets the parent.
		var sortable = $('.wsf-form-folders-sortable', folders_obj);

		if(sortable.length) {

			var indent_base = parseInt(folders_obj.attr('data-indent-base'), 10);
			var indent_step = parseInt(folders_obj.attr('data-indent-step'), 10);
			var depth_max = parseInt(folders_obj.attr('data-depth-max'), 10);
			if(isNaN(indent_base)) { indent_base = 14; }
			if(isNaN(indent_step) || (indent_step < 1)) { indent_step = 16; }
			if(isNaN(depth_max)) { depth_max = 5; }

			var row_prev = function(el) {

				var prev = el.prev();

				while(prev.length) {

					if(prev.hasClass('wsf-form-folder-row') && prev.is(':visible')) { return prev; }
					prev = prev.prev();
				}

				return $();
			};

			var next_sibling_id = function(row) {

				var depth = parseInt(row.attr('data-depth'), 10) || 0;
				var next = row.next();

				while(next.length) {

					if(!next.hasClass('wsf-form-folder-row') || !next.is(':visible')) {

						next = next.next();
						continue;
					}

					var next_depth = parseInt(next.attr('data-depth'), 10) || 0;
					if(next_depth < depth) { return 0; }
					if(next_depth === depth) { return parseInt(next.attr('data-folder-id'), 10) || 0; }
					next = next.next();
				}

				return 0;
			};

			var row_depth = function(row) {

				return parseInt(row.attr('data-depth'), 10) || 0;
			};

			var apply_depth = function(row, depth) {

				row.attr('data-depth', depth);
				row.css('padding-inline-start', (indent_base + (depth * indent_step)) + 'px');

				var add = $('[data-action="wsf-folder-add"]', row);
				if(depth >= depth_max) {

					add.addClass('wsf-form-folder-add-hidden');

				} else {

					add.removeClass('wsf-form-folder-add-hidden');
				}
			};

			var folder_path = function(row) {

				var labels = [];
				var guard = 0;
				var current = row;

				while(current.length && (guard < 20)) {

					labels.unshift($('.wsf-form-folder-label', current).first().text().trim());

					var parent_id = parseInt(current.attr('data-parent-id'), 10) || 0;
					if(!parent_id) { break; }

					current = sortable.children('.wsf-form-folder-row[data-folder-id="' + parent_id + '"]');
					guard++;
				}

				return labels.join(' / ');
			};

			var sync_after_move = function() {

				var current = sortable.children('.wsf-form-folder-row.wsf-form-folder-current');

				if(current.length) {

					$('.wsf-form-folder-breadcrumb strong').text(folder_path(current));
				}

				var source = $('#wsf-bulk-folder-source');
				if(!source.length) { return; }

				source.children('option[value!="0"]').remove();

				sortable.children('.wsf-form-folder-row').each(function() {

					var row = $(this);
					var depth = parseInt(row.attr('data-depth'), 10) || 0;
					var label = $('.wsf-form-folder-label', row).first().text().trim();
					var prefix = '';
					var i;

					for(i = 0; i < depth; i++) { prefix += '- '; }

					source.append($('<option></option>').val(row.attr('data-folder-id')).text(prefix + label));
				});
			};

			var folder_move_pending = false;

			var restore_folders = function(snapshot) {

				if(typeof snapshot !== 'string') { return; }

				sortable.html(snapshot);
				sortable.removeClass('wsf-form-folders-sorting');
			};

			var move_block_before = function(block, anchor) {

				if(!anchor.length) { return false; }
				if(block[block.length - 1][0].nextElementSibling === anchor[0]) { return false; }

				var i;

				for(i = 0; i < block.length; i++) {

					anchor.before(block[i]);
				}

				return true;
			};

			var move_block_after = function(block, anchor) {

				if(!anchor.length) { return false; }
				if(anchor[0].nextElementSibling === block[0][0]) { return false; }

				var point = anchor;
				var i;

				for(i = 0; i < block.length; i++) {

					point.after(block[i]);
					point = block[i];
				}

				return true;
			};

			// Last row of this folder, including subfolders that follow it
			var subtree_end = function(row, block) {

				var depth = row_depth(row);
				var last = row;
				var next = row.next('.wsf-form-folder-row');

				while(next.length) {

					if(block && (next[0] === block[0][0])) { break; }
					if(row_depth(next) <= depth) { break; }

					last = next;
					next = next.next('.wsf-form-folder-row');
				}

				return last;
			};

			var set_block_depth = function(block, depth_start, depth) {

				var delta = depth - depth_start;

				$.each(block, function() {

					var item = $(this);
					var next_depth = item.data('wsf-depth-orig') + delta;
					if(next_depth < 0) { next_depth = 0; }
					apply_depth(item, next_depth);
				});
			};

			sortable.on('pointerdown', '.wsf-form-folder-handle', function(e) {

				if(folder_move_pending) { return; }
				if((e.pointerType === 'mouse') && (e.button !== 0)) { return; }
				if($.WS_Form.form_folder_drag) { return; }

				e.preventDefault();

				var handle_el = this;
				var row = $(handle_el).closest('.wsf-form-folder-row');
				var depth_start = row_depth(row);
				var block = [row];
				var extra = 0;
				var next = row.next('.wsf-form-folder-row');

				while(next.length) {

					var next_depth = row_depth(next);
					if(next_depth <= depth_start) { break; }

					var rel = next_depth - depth_start;
					if(rel > extra) { extra = rel; }

					block.push(next);
					next = next.next('.wsf-form-folder-row');
				}

				$.each(block, function() {

					var item = $(this);
					item.data('wsf-depth-orig', row_depth(item));
				});

				var snapshot = sortable.html();
				var origin = {

					parent_id: row.attr('data-parent-id'),
					next_sibling_id: String(next_sibling_id(row))
				};

				var start_x = e.clientX;
				var start_y = e.clientY;
				var last_y = e.clientY;
				var depth_origin_x = e.clientX;
				var dragging = false;
				var rtl = (typeof ws_form_settings !== 'undefined') && ws_form_settings.rtl;

				if(handle_el.setPointerCapture) {

					try { handle_el.setPointerCapture(e.pointerId); } catch(err) {}
				}

				var finish = function(event) {

					$(document).off('pointermove.folderSort pointerup.folderSort pointercancel.folderSort');

					if(!dragging) { return; }

					sortable.removeClass('wsf-form-folders-sorting');
					$.each(block, function() { $(this).removeClass('wsf-form-folder-dragging'); });

					var item = block[0];
					var depth = row_depth(item);
					var parent_id = 0;
					var parent_found = (depth === 0);

					if(depth > 0) {

						var prev = row_prev(item);

						while(prev.length) {

							if(row_depth(prev) === (depth - 1)) {

								parent_id = parseInt(prev.attr('data-folder-id'), 10) || 0;
								parent_found = (parent_id > 0);
								break;
							}

							if(row_depth(prev) < (depth - 1)) { break; }
							prev = row_prev(prev);
						}
					}

					// Indent has no parent. Put the list back.
					if(!parent_found) {

						restore_folders(snapshot);
						return;
					}

					item.attr('data-parent-id', parent_id);
					$('[data-action="wsf-folder-delete"]', item).attr('data-parent-id', parent_id);

					var next_id = next_sibling_id(item);

					if((String(origin.parent_id) === String(parent_id)) && (String(origin.next_sibling_id) === String(next_id))) { return; }

					folder_move_pending = true;

					// Loader on
					ws_this.loader_on();

					ws_this.api_call('form/folder/move/', 'POST', {

						id: parseInt(item.attr('data-folder-id'), 10) || 0,
						parent_id: parent_id,
						next_sibling_id: next_id

					}, function() {

						folder_move_pending = false;

						// Loader off
						ws_this.loader_off();
						sync_after_move();

					}, function() {

						folder_move_pending = false;
						restore_folders(snapshot);

					}, false);
				};

				$(document).on('pointermove.folderSort', function(event) {

					var dy = event.clientY - last_y;

					if(!dragging) {

						if((Math.abs(event.clientY - start_y) < 4) && (Math.abs(event.clientX - start_x) < 4)) { return; }

						dragging = true;
						folder_row_suppress_click = true;
						sortable.addClass('wsf-form-folders-sorting');
						$.each(block, function() { $(this).addClass('wsf-form-folder-dragging'); });
					}

					last_y = event.clientY;

					var guard = 0;

					while(guard++ < 30) {

						var first = block[0];
						var last = block[block.length - 1];
						var prev = first.prev('.wsf-form-folder-row');
						var next_row = last.next('.wsf-form-folder-row');
						var moved = false;
						var our_depth = row_depth(first);

						if((dy < 0) && prev.length) {

							var target = prev;

							if(our_depth < row_depth(prev)) {

								var walk = prev;

								while(walk.length) {

									if(row_depth(walk) <= our_depth) {

										target = walk;
										break;
									}

									walk = walk.prev('.wsf-form-folder-row');
								}
							}

							var prev_rect = target[0].getBoundingClientRect();

							if(event.clientY < (prev_rect.top + (prev_rect.height / 2))) {

								moved = move_block_before(block, target);
							}

						} else if((dy > 0) && next_row.length) {

							var boundary = (our_depth > row_depth(next_row)) ? next_row : subtree_end(next_row, block);
							var next_rect = next_row[0].getBoundingClientRect();

							if(event.clientY > (next_rect.top + (next_rect.height / 2))) {

								moved = move_block_after(block, boundary);
							}
						}

						if(!moved) { break; }
					}

					var first_row = block[0];
					var last_row = block[block.length - 1];
					var prev_row = first_row.prev('.wsf-form-folder-row');
					var after_row = last_row.next('.wsf-form-folder-row');
					var prev_depth = prev_row.length ? row_depth(prev_row) : -1;
					var max_depth = prev_depth + 1;
					var cap = depth_max - extra;
					var min_depth = 0;
					var depth = row_depth(first_row);
					var dx;

					if(cap < 0) { cap = 0; }
					if(max_depth > cap) { max_depth = cap; }
					if(max_depth < 0) { max_depth = 0; }

					if(after_row.length && (row_depth(after_row) > depth)) {

						min_depth = row_depth(after_row);
					}

					if(min_depth > max_depth) { min_depth = max_depth; }

					dx = rtl ? (depth_origin_x - event.clientX) : (event.clientX - depth_origin_x);

					if((dx >= indent_step) && (depth < max_depth)) {

						depth += 1;
						depth_origin_x = event.clientX;

					} else if((dx <= -indent_step) && (depth > min_depth)) {

						depth -= 1;
						depth_origin_x = event.clientX;
					}

					if(depth < min_depth) { depth = min_depth; }
					if(depth > max_depth) { depth = max_depth; }

					if(depth !== row_depth(first_row)) {

						set_block_depth(block, depth_start, depth);
						depth_origin_x = event.clientX;
					}

				});

				$(document).on('pointerup.folderSort pointercancel.folderSort', finish);
			});
		}

		}

		// Resize
		var handle = $('.wsf-sidebar-resize', folders_obj);
		if(!handle.length) { return; }

		handle.on('mousedown', function(e) {

			e.preventDefault();

			var handle_el = this;
			var start_x = e.clientX;
			var width_start = folders_obj.outerWidth();
			var width_min = parseInt(folders_obj.attr('data-width-min'), 10) || 180;
			var width_max = parseInt(folders_obj.attr('data-width-max'), 10) || 420;
			var width_new = width_start;
			var rtl = (typeof ws_form_settings !== 'undefined') && ws_form_settings.rtl;

			handle_el.classList.add('wsf-sidebar-resize-active');

			function on_drag(e) {

				var delta_x = e.clientX - start_x;
				if(rtl) { delta_x = -delta_x; }
				width_new = width_start + delta_x;
				if(width_new < width_min) { width_new = width_min; }
				if(width_new > width_max) { width_new = width_max; }

				var list = document.getElementById('wsf-form-list');
				if(list) {

					var available = list.clientWidth - 320;
					if((available > width_min) && (width_new > available)) { width_new = available; }
					list.style.setProperty('--wsf-form-folders-width', width_new + 'px');
				}
			}

			function on_stop() {

				$(document).off('mousemove.formFoldersResize', on_drag);
				$(document).off('mouseup.formFoldersResize', on_stop);
				handle_el.classList.remove('wsf-sidebar-resize-active');

				if(width_start !== width_new) {

					ws_this.api_call('sidebar/width/', 'POST', {

						sidebar_width: width_new,
						sidebar_context: 'form_list'

					}, function() {

						ws_this.loader_off();
					});
				}
			}

			$(document).on('mousemove.formFoldersResize', on_drag);
			$(document).on('mouseup.formFoldersResize', on_stop);
		});
	}

	$.WS_Form.prototype.form_lock_list_init = function(table_obj) {

		$('[data-action-ajax="wsf-form-lock"]', table_obj).on('click', function(e) {

			e.preventDefault();
			e.stopPropagation();

			var button = $(this);
			var id = button.attr('data-id');
			var object = button.attr('data-object');
			var locked = button.hasClass('wsf-form-lock-on');
			var path = object + '/' + id + '/' + (locked ? 'unlock' : 'lock') + '/';

			var form_lock_request = function() {

			$.WS_Form.this.loader_on();

			$.WS_Form.this.api_call(path, 'POST', false, function() {

				$.WS_Form.this.loader_off();

				var now_locked = !locked;
				var can_lock = (button.attr('data-can-lock') === '1');
				var can_unlock = (button.attr('data-can-unlock') === '1');
				var row = button.closest('tr');
				var status = $('[data-action-ajax="wsf-form-status"]', row);

				$('.row-actions .trash', row).toggleClass('hidden', now_locked);

				if(object === 'style') {

					$('.row-actions .reset, .row-actions .default, .row-actions .default_conv', row).toggleClass('hidden', now_locked);
				}

				if(now_locked) {

					button.addClass('wsf-form-lock-on').attr('title', button.attr('data-title-unlock'));
					status.prop('disabled', true);
					status.next('label').attr('title', status.attr('data-title-locked'));

					if(!can_unlock) {

						button.replaceWith('<span class="wsf-form-lock wsf-form-lock-on" title="' + button.attr('data-title-unlock') + '">' + $('.wsf-icon-lock', button).html() + '</span>');
					}

				} else {

					status.prop('disabled', false);
					status.next('label').attr('title', status.is(':checked') ? $.WS_Form.this.language('publish') : $.WS_Form.this.language('draft'));

					if(!can_lock) {

						button.remove();

					} else {

						button.removeClass('wsf-form-lock-on').attr('title', button.attr('data-title-lock'));
					}
				}
			});

			};

			if((object === 'form') || (object === 'style')) {

				var confirm_key = (object === 'form') ? (locked ? 'form_unlock_confirm' : 'form_lock_confirm') : (locked ? 'style_unlock_confirm' : 'style_lock_confirm');
				var label_key = (object === 'form') ? (locked ? 'form_unlock' : 'form_lock') : (locked ? 'style_unlock' : 'style_lock');

				$.WS_Form.this.confirm_modal(

					$.WS_Form.this.language(confirm_key, false, false),
					form_lock_request,
					{
						title: $.WS_Form.this.language(label_key),
						confirm_label: $.WS_Form.this.language(label_key)
					}
				);

				return;
			}

			form_lock_request();
		});
	}

	// WP List Table - Style
	$.WS_Form.prototype.wp_list_table_style = function() {

		this.style_id = 0;

		this.form_lock_list_init($('#wsf-style-list-table'));

		var style_list_table_obj = $('#wsf-style-list-table');

		// Style actions
		$('[data-action="wsf-clone"], [data-action="wsf-delete"], [data-action="wsf-export"], [data-action="wsf-restore"]', style_list_table_obj).on('click', function() {

			$('#wsf-action').val($(this).attr('data-action'));
			$('#wsf-id').val($(this).attr('data-id'));
			$('#wsf-action-do').trigger('submit');
		});

		$('[data-action="wsf-default"]', style_list_table_obj).on('click', function() {

			var action = $(this).attr('data-action');
			var id = $(this).attr('data-id');

			$.WS_Form.this.confirm_modal(

				$.WS_Form.this.language('styler_default_confirm', false, false),
				function() {

					$('#wsf-action').val(action);
					$('#wsf-id').val(id);
					$('#wsf-action-do').trigger('submit');
				},
				{
					title: $.WS_Form.this.language('confirm'),
					confirm_label: $.WS_Form.this.language('confirm')
				}
			);
		});

		$('[data-action="wsf-default-conv"]', style_list_table_obj).on('click', function() {

			var action = $(this).attr('data-action');
			var id = $(this).attr('data-id');

			$.WS_Form.this.confirm_modal(

				$.WS_Form.this.language('styler_default_conv_confirm', false, false),
				function() {

					$('#wsf-action').val(action);
					$('#wsf-id').val(id);
					$('#wsf-action-do').trigger('submit');
				},
				{
					title: $.WS_Form.this.language('confirm'),
					confirm_label: $.WS_Form.this.language('confirm')
				}
			);
		});

		$('[data-action="wsf-reset"]', style_list_table_obj).on('click', function() {

			var action = $(this).attr('data-action');
			var id = $(this).attr('data-id');

			$.WS_Form.this.confirm_modal(

				$.WS_Form.this.language('styler_reset_confirm', false, false),
				function() {

					$('#wsf-action').val(action);
					$('#wsf-id').val(id);
					$('#wsf-action-do').trigger('submit');
				},
				{
					title: $.WS_Form.this.language('confirm'),
					confirm_label: $.WS_Form.this.language('reset'),
					confirm_button_class: 'wsf-button-danger'
				}
			);
		});

		// Style upload — viewport-fixed drop zone
		this.object_upload_dropzone_init({

			object: 'style',
			button_selector: '[data-action-button="wsf-style-upload"]',
			success_callback: function() {

				location.reload();
			}
		});

		// Toggle status
		$('[data-action-ajax="wsf-style-status"]', style_list_table_obj).on('click', function() {

			var style_id = $(this).attr('data-id');
			var status = $(this).is(':checked');

			// Loader on
			$.WS_Form.this.loader_on();

			var status_label_obj = $('#wsf-status-' + style_id + '-label');

			if(status) {

				// Set title
				status_label_obj.attr('title', $.WS_Form.this.language('publish'))

				// Publish
				$.WS_Form.this.api_call('style/' + style_id + '/publish/', 'POST', false, function(response) {

					// Loader off
					$.WS_Form.this.loader_off();
				});

			} else {

				// Set title
				status_label_obj.attr('title', $.WS_Form.this.language('draft'));

				// Draft
				$.WS_Form.this.api_call('style/' + style_id + '/draft/', 'POST', false, function(response) {

					// Loader off
					$.WS_Form.this.loader_off();
				});
			}
		});

		// Prevent default on server side functions (Stops page jumping)
		$('[data-action="wsf-clone"], [data-action="wsf-delete"], [data-action="wsf-export"], [data-action="wsf-default"], [data-action="wsf-default-conv"], [data-action="wsf-reset"], [data-action="wsf-restore"]', style_list_table_obj).on('click', function(e) {

			e.preventDefault();
		});

		// Get configuration
		this.get_configuration(function() {

			$.WS_Form.this.loader_off();
		});
	}

	// Clipboard copying
	$.WS_Form.prototype.clipboard = function(obj, language_id, type) {

		var ws_this = this;

		var clipboard_click = function(e) {

			e.preventDefault();

			// Get text to copy
			var copy_text = $(this).attr('data-copy-text');
			if(copy_text === undefined) {

				var copy_text = $(this).html();
				if(copy_text === undefined) {

					return;
				}
			}

			// Copy text to clipboard
			var copy_to_obj = $('<input>');
			$('body').append(copy_to_obj);
			copy_to_obj.val(copy_text).trigger('select');
			document.execCommand('copy');
			copy_to_obj.remove();

			var settings_feedback_parent = $(this).closest('.wsf-settings-copy-inline');
			if(settings_feedback_parent.length) {

				var msg = (typeof ws_form_settings !== 'undefined' && typeof ws_form_settings.settings_copy_feedback === 'string') ? ws_form_settings.settings_copy_feedback : 'Copied';
				$('.wsf-settings-copy-feedback', settings_feedback_parent).remove();
				settings_feedback_parent.append('<div class="wsf-helper wsf-settings-copy-feedback">' + ws_this.esc_html(msg) + '</div>');
				setTimeout(function() { $('.wsf-settings-copy-feedback', settings_feedback_parent).remove(); }, 2000);
				return;
			}

			if(language_id !== undefined) {

				// Show copied message
				switch(type) {

					case 'table' :

						var helper_obj = $(this).closest('td');

						if(helper_obj && helper_obj.length) {

							helper_obj.append('<div class="wsf-helper">' + $.WS_Form.this.language(language_id) + '</div>');
							setTimeout(function() { $('.wsf-helper', helper_obj).remove(); }, 2000);
						}

						break;

					default :

						// Store old HTML
						var obj = $(this);
						var html_old = obj.html();

						// Set HTML
						obj.html(ws_this.language(language_id));

						// Recall old HTML
						setTimeout(function() {

							obj.html(html_old);

						}, 2000);
				}
			}
		};

		// Copy shortcode to clipboard
		$('[data-action="wsf-clipboard"]', obj).off('click.wsfClipboard').on('click.wsfClipboard', clipboard_click);

		// Keyboard (Enter / Space) for focusable copy targets
		$('[data-action="wsf-clipboard"][tabindex], .wsf-settings-copy-target[data-action="wsf-clipboard"]', obj).off('keydown.wsfClipboard').on('keydown.wsfClipboard', function(e) {

			if(e.key !== 'Enter' && e.key !== ' ') { return; }
			e.preventDefault();
			clipboard_click.call(this, e);
		});
	}

	// WP List Table - Submit
	$.WS_Form.prototype.wp_list_table_submit = function(form_id) {

		var submissions_obj = $('#wsf-submissions');

		// Hide ID column hide option
		$('#id-hide').parent().remove();

		// Change form
		$('#wsf_filter_id', submissions_obj).on('change', function() {

			$.WS_Form.this.wp_list_table_filter_do()
		});

		// Bulk action
		$('#doaction', submissions_obj).on('click', function(e) {

			var action = $('#bulk-action-selector-top', submissions_obj).val();

			switch(action) {

				case 'wsf-bulk-export' :

					e.preventDefault();

					var submit_ids = [];

					$('input:checkbox[name="bulk-ids[]"]:checked').each(function(){

						submit_ids.push($(this).val());
					});

					if(submit_ids.length) {

						$.WS_Form.this.submit_export(submit_ids);
					}

					break;
			}
		});

		// Set form ID
		this.form_id = form_id;
		if(this.form_id == 0) { return; }

		// Hide column
		$(document).on('click', '#screen-options-wrap .hide-column-tog', function() {

			var params = {

				hidden: columns.hidden()
			};

			$.WS_Form.this.api_call('helper/user_meta_hidden_column/', 'POST', params, null, null, false, true, true);
		});

		// Toggle status
		$('[data-action-ajax="wsf-submit-starred"]', submissions_obj).on('click', function(e) {

			e.preventDefault();

			var submit_id = $(this).attr('data-id');
			var starred = $(this).hasClass('wsf-starred-on');
			var starred_obj = $(this);

			// Loader on
			$.WS_Form.this.loader_on();

			if(starred) {

				// Remove class
				$(this).removeClass('wsf-starred-on');

				// Starred - On
				$.WS_Form.this.api_call('submit/' + submit_id + '/starred/off/', 'POST', false, function(response) {

					// Loader off
					$.WS_Form.this.loader_off();
				});

			} else {

				// Add class
				$(this).addClass('wsf-starred-on');

				// Starred - Off
				$.WS_Form.this.api_call('submit/' + submit_id + '/starred/on/', 'POST', false, function(response) {

					// Loader off
					$.WS_Form.this.loader_off();
				});
			}
		});

		// Toggle viewed
		$('[data-action-ajax="wsf-submit-viewed"]', submissions_obj).on('click', function(e) {

			e.preventDefault();

			var submit_id = $(this).attr('data-id');
			var viewed = !$(this).closest('tr').hasClass('wsf-submit-not-viewed');
			var viewed_obj = $(this);

			// Loader on
			$.WS_Form.this.loader_on();

			if(viewed) {

				// Remove class
				viewed_obj.closest('tr').addClass('wsf-submit-not-viewed');

				// Set link text
				viewed_obj.html($.WS_Form.this.language('viewed_off'));

				// Mark as unread
				$.WS_Form.this.api_call('submit/' + submit_id + '/viewed/off/', 'POST', false, function(response) {

					// Update submission count in admin menu
					if(typeof window.wsf_admin_wp_count_submit_unread_ajax === 'function') {

						window.wsf_admin_wp_count_submit_unread_ajax($.WS_Form.this.form_id);
					}

					// Loader off
					$.WS_Form.this.loader_off();
				});

			} else {

				// Add class
				viewed_obj.closest('tr').removeClass('wsf-submit-not-viewed');

				// Set link text
				viewed_obj.html($.WS_Form.this.language('viewed_on'));

				// Mark as read
				$.WS_Form.this.api_call('submit/' + submit_id + '/viewed/on/', 'POST', false, function(response) {

					// Update submission count in admin menu
					if(typeof window.wsf_admin_wp_count_submit_unread_ajax === 'function') {

						window.wsf_admin_wp_count_submit_unread_ajax($.WS_Form.this.form_id);
					}

					// Loader off
					$.WS_Form.this.loader_off();
				});
			}
		});

		// Prevent default on server side functions (Stops page jumping)
		$('[data-action="wsf-delete"], [data-action="wsf-export"]', submissions_obj).on('click', function(e) {

			e.preventDefault();
		});

		// Tooltips
		this.tooltips();

		// Get configuration
		this.get_configuration(function() {

			// Get form
			$.WS_Form.this.get_form(function() {

				// Initialize the submit page
				$.WS_Form.this.wp_list_table_submit_init();

				// Initialize key down events
				$.WS_Form.this.keydown_events_init();

				// Loader off
				$.WS_Form.this.loader_off();

				// Auto-load from URL hash after get_form's loader_off (runs after this callback)
				setTimeout(function() {

					$.WS_Form.this.wp_list_table_submit_hash_load();
				}, 0);
			});
		});
	}

	// WP List Table - Submit - Auto-load submission from URL hash
	$.WS_Form.prototype.wp_list_table_submit_hash_load = function() {

		if(!window.location.hash) { return; }

		var id = Number(window.location.hash.substring(1));
		if(isNaN(id) || (id < 1)) { return; }

		this.submit_action('wsf-view', id);
	}

	// WP List Table - Submit - Init
	$.WS_Form.prototype.wp_list_table_submit_init = function() {

		// Set as sidebar closed
		$('#wpcontent').addClass('wsf-sidebar-closed');

		// Set globals
		this.set_globals('ws-form', 'public');

		// Preloaded draft form (from page embed) for preview submissions
		if(
			(typeof window.wsf_form_json_draft !== 'undefined') &&
			(typeof window.wsf_form_json_draft[this.form_id] !== 'undefined')
		) {
			this.form_draft = window.wsf_form_json_draft[this.form_id];
		}

		// Build data cache
		this.data_cache_build();

		// Build field type cache
		this.field_type_cache_build();

		// Action
		$('[data-action]:not([data-action="wsf-clipboard"])').on('click', function() {

			var id = $(this).attr('data-id');
			var action = $(this).attr('data-action');

			// Modals and dual-list controls manage their own actions
			if(
				$(this).closest('.wsf-modal').length ||
				(action && (action.indexOf('wsf-dual-list-') === 0))
			) {
				return;
			}

			switch(action) {

				case 'wsf-view' :
				case 'wsf-edit' :

					$.WS_Form.this.submit_action(action, id);
					break;

				case 'wsf-export-all' :

					$.WS_Form.this.submit_export();
					break;

				case 'wsf-export' :

					var submit_id = $(this).attr('data-id');
					$.WS_Form.this.submit_export([submit_id]);
					break;

				default :

					$('#ws-form-action').val(action);
					$('#ws-form-submit-id').val(id);
					$('#ws-form-action-do').trigger('submit');
			}
		});

		// Filter
		$('#wsf_filter_do').on('click', function(e) {

			$.WS_Form.this.wp_list_table_filter_do()
		})

		// Reset
		$('#wsf_filter_reset').on('click', function(e) {

			$('#wsf_filter_date_from').val('');
			$('#wsf_filter_date_to').val('');
			$('#wsf_filter_keyword').val('');

			$.WS_Form.this.wp_list_table_filter_do()
		})

		// Date fields
		$('#wsf_filter_date_from,#wsf_filter_date_to').datepicker();

		// Export columns dual-list
		this.settings_dual_list_init($('#wsf-submit-export-columns-modal'));

		// Clear export column error when selection changes
		$('#wsf-submit-export-columns').off('change.wsfSubmitExportColumns').on('change.wsfSubmitExportColumns', function() {

			$.WS_Form.this.submit_export_columns_error_hide();
		});

		// Export columns modal
		this.submit_export_columns_modal = new WS_Form_Modal({

			id: 'wsf-submit-export-columns-modal',
			on_open: function() {

				$.WS_Form.this.submit_export_columns_error_hide();
			},
			on_close: function() {

				$.WS_Form.this.submit_export_columns_error_hide();
			},
			on_action: function(action, button_obj, e) {

				if(action === 'wsf-submit-export-columns-export') {

					e.preventDefault();
					e.stopPropagation();
					$.WS_Form.this.submit_export_columns_start();
				}
			}
		});
	}

	// Submit export - open column picker
	$.WS_Form.prototype.submit_export = function(submit_ids) {

		// Store pending export filters
		this.submit_export_pending = {

			submit_ids: (typeof submit_ids !== 'undefined') ? submit_ids : false
		};

		if(!$('#wsf-submit-export-columns').length) {

			this.error('error_submit_export_columns');
			return;
		}

		this.submit_export_columns_modal_show();
	}

	// Save selection and start export
	$.WS_Form.prototype.submit_export_columns_start = function() {

		var select_el = document.getElementById('wsf-submit-export-columns');
		if(!select_el) {

			this.error('error_submit_export_columns');
			return;
		}

		var select_obj = $(select_el);
		var columns = select_obj.data('wsfDualListSelectedOrder');
		var columns_hidden = [];
		var options = select_el.options;
		var selected_set = {};
		var i;

		if(!Array.isArray(columns) || !columns.length) {

			columns = [];

			for(i = 0; i < options.length; i++) {

				if(options[i].selected) {

					columns.push(options[i].value);
				}
			}
		}

		for(i = 0; i < columns.length; i++) {

			selected_set[String(columns[i])] = true;
		}

		for(i = 0; i < options.length; i++) {

			var value_key = String(options[i].value);

			if(!selected_set[value_key]) {

				columns_hidden.push(value_key);
			}
		}

		if(!columns.length) {

			this.submit_export_columns_error_show();
			return;
		}

		this.submit_export_columns_error_hide();

		var pending = this.submit_export_pending || {};
		var ws_this = this;

		// Progress UI immediately; save prefs, then start CSV
		this.submit_export_columns_modal_hide();
		this.submit_export_popup_show();

		this.api_call('submit/export/columns/', 'POST', {

			columns_hidden: columns_hidden,
			columns_order: columns

		}, function() {

			ws_this.submit_export_run(pending.submit_ids, columns);

		}, function() {

			ws_this.submit_export_popup_hide();
			ws_this.submit_export_columns_modal_show();

		}, false, true, true);
	}

	// Build export request and run paged export
	$.WS_Form.prototype.submit_export_run = function(submit_ids, columns) {

		// Show progress popup
		this.submit_export_popup_show();

		var data = {

			'id': this.form_id,
			'columns': columns
		};

		if(submit_ids) {

			data.submit_ids = submit_ids;

		} else {

			data.date_from = $('#wsf_filter_date_from').val();
			data.date_to = $('#wsf_filter_date_to').val();
			data.keyword = $('#wsf_filter_keyword').val();
		}

		// Current status tab (needed so spam/trash exports are not excluded)
		var status = this.submit_export_get_status();
		if(status) {

			data['ws-form-status'] = status;
		}

		// NONCE
		data[ws_form_settings.wsf_nonce_field_name] = ws_form_settings.wsf_nonce;

		this.submit_export_do(data);
	}

	// Current submissions status from URL
	$.WS_Form.prototype.submit_export_get_status = function() {

		var match = window.location.search.match(/[?&]ws-form-status=([^&]*)/);

		if(!match) { return ''; }

		try {

			return decodeURIComponent(match[1].replace(/\+/g, ' '));

		} catch (e) {

			return match[1];
		}
	}

	$.WS_Form.prototype.submit_export_do = function(data, page, hash, records_total) {

		if(typeof page === 'undefined') { page = 0; }

		data.page = page;

		if(typeof hash !== 'undefined') { data.hash = hash; }

		var url = ws_form_settings.url_ajax + 'submit/export/';

		// Make AJAX request
		$.ajax({

			url: url,
			type: 'POST',
			data: data,

			beforeSend: function(xhr) {

				xhr.setRequestHeader('X-WP-Nonce', ws_form_settings.x_wp_nonce);
			},

			success: function(response) {

				// Check for error
				if(response.error) {

					// Hide popup
					$.WS_Form.this.submit_export_popup_hide();

					$.WS_Form.this.error('error_submit_export', response.error_message);

					return;
				}

				// Check response
				if(typeof response.complete !== 'undefined') {

					var complete = response.complete;
					var hash = response.hash;

					// Get popup object
					var popup_obj = $('#wsf-submit-export-popup');

					if(complete) {

						// Set progress bar value
						$('.wsf-popup-progress-bar progress', popup_obj).val(100);

						// Hide popup
						setTimeout(function() {

							$.WS_Form.this.submit_export_popup_hide();

						}, 1000);

						// Redirect to download export
						location.href = response.url;

					} else {

						// Check for records total
						if(response.records_total !== false) {

							records_total = response.records_total;
						}

						// Calculate progress
						var progress = Math.round((records_total ? (response.records_processed / records_total) : 0) * 100, 0);

						// Hide text
						$('.wsf-popup-progress-inner p', popup_obj).hide();

						// Show progress bar
						$('.wsf-popup-progress-bar', popup_obj).show();

						// Set progress bar value
						$('.wsf-popup-progress-bar progress', popup_obj).val(progress);

						// Process next page
						$.WS_Form.this.submit_export_do(data, page + 1, hash, records_total);
					}

				} else {

					// Hide popup
					$.WS_Form.this.submit_export_popup_hide();
				}
			},

			error: function(response){

				// Hide popup
				$.WS_Form.this.submit_export_popup_hide();

				// Process error
				$.WS_Form.this.api_call_error_handler(response, url);
			}
		});
	}

	// Submit export columns modal - Show
	$.WS_Form.prototype.submit_export_columns_modal_show = function() {

		if(this.submit_export_columns_modal) {

			this.submit_export_columns_modal.open();
		}
	}

	// Submit export columns modal - Hide
	$.WS_Form.prototype.submit_export_columns_modal_hide = function() {

		if(this.submit_export_columns_modal) {

			this.submit_export_columns_modal.close();
		}
	}

	// Submit export columns modal - Error show
	$.WS_Form.prototype.submit_export_columns_error_show = function() {

		var error_obj = $('#wsf-submit-export-columns-error');
		if(!error_obj.length) { return; }

		$('p', error_obj).text(this.language('error_submit_export_columns', false, false));
		error_obj.show();
	}

	// Submit export columns modal - Error hide
	$.WS_Form.prototype.submit_export_columns_error_hide = function() {

		$('#wsf-submit-export-columns-error').hide();
	}

	// Submit export popup - Show
	$.WS_Form.prototype.submit_export_popup_show = function() {

		// Get popup object
		var popup_obj = $('#wsf-submit-export-popup');

		// Show text
		$('.wsf-popup-progress-inner p', popup_obj).show();

		// Hide progress bar
		$('.wsf-popup-progress-bar', popup_obj).hide();

		// Show popup
		popup_obj.show();
	}

	// Submit export popup - Hide
	$.WS_Form.prototype.submit_export_popup_hide = function() {

		$('#wsf-submit-export-popup').hide();
	}

	// Remove hidden form elements we don't need
	$.WS_Form.prototype.wp_list_table_filter_do = function() {

		$('#wsf-submissions form [name="_wp_http_referer"]').remove();
		$('#wsf-submissions form [name="_wpnonce"]').remove();
		$('#wsf-submissions form [name="action"]').attr('disabled', 'disabled');
		$('#wsf-submissions form [name="action2"]').attr('disabled', 'disabled');
		$('#current-page-selector').val('1');

		$('#wsf-submissions form').trigger('submit');
	}

	// Submit actions
	$.WS_Form.prototype.submit_action = function(action, id) {

		switch(action) {

			case 'wsf-view' :

				this.submit_render(id, true);
				break;

			case 'wsf-edit' :

				this.submit_render(id, false);
				break;
		}
	}

	// Request a submit record
	$.WS_Form.prototype.submit_render = function(id, view) {

		// Mark as read in interface
		var viewed_obj = $('[data-action-ajax="wsf-submit-viewed"][data-id="' + this.esc_selector(id) + '"]');
		viewed_obj.closest('tr').removeClass('wsf-submit-not-viewed');
		viewed_obj.html($.WS_Form.this.language('viewed_on'));

		// Get sidebar outer object
		var sidebar_outer_obj = $('#wsf-sidebar-submit');

		// Clear submit ID
		$('h2 span', sidebar_outer_obj).html('');

		// Make API call to get the submit record
		this.api_call('submit/' + id, 'GET', false, function(response) {

			if(typeof response.data === 'undefined') { return; }

			// Get submit data
			var submit = response.data;

			// Preview?
			var preview = (typeof submit.preview !== 'undefined') ? submit.preview : false;

			if(!preview && $.WS_Form.this.form.published_checksum) {

				// Render submit using published form data (preloaded on page)
				$.WS_Form.this.submit_render_do(submit, $.WS_Form.this.form, view);

			} else if($.WS_Form.this.form_draft !== false) {

				// Render submit using preloaded draft form data
				$.WS_Form.this.submit_render_do(submit, $.WS_Form.this.form_draft, view);

			} else {

				// Fallback: get draft form data via API
				$.WS_Form.this.api_call('form/' + $.WS_Form.this.form_id + '/full/', 'GET', false, function(response) {

					// Store form data
					$.WS_Form.this.form_draft = response.form;

					// Render submit using draft form data
					$.WS_Form.this.submit_render_do(submit, $.WS_Form.this.form_draft, view);

				}, false, false, false, false, true);
			}

			// Refresh admin menu badge after viewed is saved — deferred so it
			// cannot block sidebar paint (uses its own getJSON, not api_call)
			if(typeof window.wsf_admin_wp_count_submit_unread_ajax === 'function') {

				setTimeout(function() {

					window.wsf_admin_wp_count_submit_unread_ajax();
				}, 0);
			}
		});
	}

	$.WS_Form.prototype.submit_render_do = function(submit, form, view) {

		var submit_scratch = $.extend(true, {}, submit); // Deep clone
		var sidebar_outer_obj = $('#wsf-sidebar-submit');

		// Checks
		if(
			(typeof form === 'undefined') ||
			(typeof form.groups === 'undefined') ||
			(parseInt(submit.form_id) !== parseInt(this.form_id, 10))
		) {
			// Turn off loader
			this.loader_off();

			return;
		}

		// Should e-commerce fields be editable?
		var submit_edit_ecommerce = this.get_object_value($.WS_Form.settings_plugin, 'submit_edit_ecommerce');

		// Are there groups?
		var has_groups = (form.groups.length > 1);

		// Is there meta data?
		var has_meta = (typeof submit.meta !== 'undefined');

		// Encrypted?
		var encrypted_html = (submit.encrypted) ? '<div class="wsf-encrypted"' + this.esc_attr_tooltip(this.language('submit_encrypted'), 'top-center') + '>' + this.svg('readonly') + '</div>' : '';

		// Section repeatable
		var section_repeatable = (typeof submit.section_repeatable !== 'undefined') ? submit.section_repeatable : false;

		// Expand / Contract
		var expand_contract = '<div data-action="wsf-sidebar-expand"' + this.esc_attr_tooltip(this.language('sidebar_expand'), 'bottom-right') + '>' + this.svg('expand') + '</div>';
		expand_contract += '<div data-action="wsf-sidebar-contract"' + this.esc_attr_tooltip(this.language('sidebar_contract'), 'bottom-right') + '>' + this.svg('contract') + '</div>';

		// Header close (shown on mobile; footer Close remains on all sizes)
		var sidebar_close = '<div data-action="wsf-sidebar-close"' + this.esc_attr_tooltip(this.language('close'), 'bottom-right') + '>' + this.svg('delete') + '</div>';

		// Title
		var sidebar_html_title = '<div class="wsf-sidebar-header"><div class="wsf-sidebar-icon">' + this.svg('table') + '</div><h2>' + this.language('submission') + '</h2>' + encrypted_html + '<code></code>' + expand_contract + sidebar_close + '</div>';

		// Info
		var sidebar_html_info = '<table id="wsf-sidebar-info">';

		sidebar_html_info += this.submit_row_render(submit, 'status_full', this.language('submit_status'), 'status');
		sidebar_html_info += this.submit_row_render(submit, 'date_added_wp', this.language('submit_date_added'));
		sidebar_html_info += this.submit_row_render(submit, 'date_updated_wp', this.language('submit_date_updated'));
		sidebar_html_info += this.submit_row_render(submit, 'user_id', this.language('submit_user'), 'user');
		sidebar_html_info += this.submit_row_render(submit, 'duration', this.language('submit_duration'), 'duration');

		sidebar_html_info += '</table>';

		// Inner
		var sidebar_html = '<form class="wsf-sidebar-inner" id="ws-form-submit" data-id="' + this.esc_attr(submit.id) + '">';

		// No meta data
		if(!has_meta) { return sidebar_html; }

		// Run through each group
		for(var group_index in form.groups) {

			if(!form.groups.hasOwnProperty(group_index)) { continue; }

			var group = form.groups[group_index];

			// Check for sections
			if((typeof group.sections === 'undefined') || (group.sections.length == 0)) { continue; }

			// Run through each section
			var group_label_rendered = false;
			for(var section_index in group.sections) {

				if(!group.sections.hasOwnProperty(section_index)) { continue; }

				// Get section
				var section = group.sections[section_index];

				// Get section ID
				var section_id = section.id;

				// Build section ID string
				var section_id_string = 'section_' + section_id;
				var section_repeatable_array = (

					(section_repeatable !== false) &&
					(typeof section_repeatable[section_id_string] !== 'undefined') &&
					(typeof section_repeatable[section_id_string].index !== 'undefined')

				) ? section_repeatable[section_id_string].index : [false];

				// Run through each field
				for(var field_index in section.fields) {

					if(!section.fields.hasOwnProperty(field_index)) { continue; }

					var field = section.fields[field_index];

					if(typeof $.WS_Form.field_type_cache[field.type] === 'undefined') { continue; }

					// Get field type
					var field_type = $.WS_Form.field_type_cache[field.type];

					// Determine if meta data would exist for this field type
					var submit_save = (typeof field_type.submit_save !== 'undefined') ? field_type.submit_save : false;

					// If not, delete it
					if(!submit_save) { delete section.fields[field_index]; }
				}

				// Remove empty elements after delete
				section.fields = this.array_remove_empty(section.fields);

				// Check for fields
				if((typeof section.fields === 'undefined') || (section.fields.length == 0)) { continue; }

				// Build fieldset HTML
				var fieldset_html = '';

				// Group label
				if(has_groups && !group_label_rendered) { fieldset_html += '<h3>' + this.esc_html(group.label) + "</h3>\n"; group_label_rendered = true; }

				if(section.meta.label_render) { fieldset_html += '<legend>' + this.esc_html(section.label) + "</legend>\n"; }

				// Loop through section_repeatable_array
				for(var section_repeatable_array_index in section_repeatable_array) {

					if(!section_repeatable_array.hasOwnProperty(section_repeatable_array_index)) { continue; }

					// Check if repeatable
					var section_repeatable_index = section_repeatable_array[section_repeatable_array_index];
					var section_repeatable_suffix = '';

					// Repeatable, so render fieldset and set field_name suffix
					if(section_repeatable_index !== false) {

						// Repeatable section found
						section_repeatable_index = parseInt(section_repeatable_index, 10);
						if(section_repeatable_index <= 0) { continue; }

						// Render fieldset
						fieldset_html += '<fieldset class="wsf-fieldset wsf-fieldset-repeatable" data-repeatable data-repeatable-index="' + this.esc_attr(section_repeatable_index) + '" data-id="' + this.esc_attr(section_id) + '"><legend>#' + (parseInt(section_repeatable_array_index, 10) + 1)  + '</legend>';

						// Set field_name suffix
						var section_repeatable_suffix = '_' + section_repeatable_index;
					}

					// Run through each field
					for(var field_index in section.fields) {

						if(!section.fields.hasOwnProperty(field_index)) { continue; }

						var field = section.fields[field_index];
						var field_name = this.field_name_prefix + field.id + section_repeatable_suffix;
						var value = (typeof submit.meta[field_name] !== 'undefined') ? submit.meta[field_name].value : '';


						fieldset_html += '<div class="wsf-field-wrapper" data-id="' + this.esc_attr(field.id) + '" data-type="' + this.esc_attr(field.type) + '"' + (section_repeatable_index ? (' data-repeatable-index="' + this.esc_attr(section_repeatable_index) + '"') : '') + '>';

						// Get field type
						var field_type = field.type;

						// Get field type config
						if(typeof $.WS_Form.field_type_cache[field_type] === 'undefined') { continue; }
						var field_type_config = $.WS_Form.field_type_cache[field_type];

						// WPAutoP?
						var wpautop = $.WS_Form.this.wpautop_parse_variable(field, field_type_config);
						if(wpautop && view) { value = $.WS_Form.this.wpautop(value); }

						// Get whether field can be edited or not
						var submit_edit = (typeof field_type_config.submit_edit !== 'undefined') ? field_type_config.submit_edit : false;

						// Is this an e-commerce price? If so and price editing is allowed, set submit_edit to true
						var submit_edit_ecommerce_field = (typeof field_type_config.submit_edit_ecommerce !== 'undefined') ? field_type_config.submit_edit_ecommerce : false;
						if(submit_edit_ecommerce && submit_edit_ecommerce_field) { submit_edit = true; }

						// Get field type ID
						var field_type_id = (typeof field_type_config.submit_edit_type !== 'undefined') ? field_type_config.submit_edit_type : field_type;
						if(field_type_id !== field.type) { field.type = field_type_id; }

						// If editing, show fields in view mode if config says they cannot be edited
						var field_view = !view ? !submit_edit : view;

						if(submit_edit) {

							// Create blank scratch data if not found in original submit
							if((typeof submit.meta[field_name] === 'undefined')) {

								submit_scratch.meta[field_name] = {

									'id' :			field.id,
									'value' :		'', 
									'type' :		field.type
								};
							}

						} else {

							// Delete from scratch if it cannot be edited to that it is not included in the AJAX PUT request
							delete(submit_scratch.meta[field_name])
						}

						// Render field by field type
						if(field_view) {

							var field_mask = '<div><strong>' + this.esc_html(field.label) + '</strong><br />#field</div>';

						} else {

							var field_mask = '#field';
						}

						var field_html = false;

						// Field HTML by field type
						if(field_view && (field_html === false) && (value != '')) {

							switch(field_type_id) {

								case 'url' :

									var value_url = this.get_url(value);
									field_html = (value_url ? ('<a href="' + this.esc_url(value) + '" target="_blank">' + this.esc_html(value) + '</a>') : this.esc_html(value));
									break;

								case 'tel' :

									var value_tel = this.get_tel(value);
									field_html = (value_tel ? ('<a href="' + this.esc_url('tel:' + value_tel) + '">' + this.esc_html(value) + '</a>') : this.esc_html(value));

									break;

								case 'email' :

									var value_email = this.get_email(value);
									field_html = (value_email ? ('<a href="' + this.esc_url('mailto:' + value) + '">' + this.esc_html(value) + '</a>') : this.esc_html(value));
									break;

								case 'textarea' :

									if(typeof value === 'string') {

										// Add additional new lines to ending </p> tags to improve wpautop
										value = this.replace_all(value, '</p>', "\n")

										// Strip all HTML to avoid formatting issues and XSS issues
										field_html = this.html_strip(value);

										// WPAutoP
										var wpautop = this.wpautop_parse_variable(field, field_type_config);
										if(wpautop) { field_html = this.wpautop(field_html); }
									}

									break;
							}
						}

						// HTML encode
						if(typeof value === 'object') {

							for(var key in value) {

								if(!value.hasOwnProperty(key)) { continue; }

								if(typeof value[key] === 'string') {

									value[key] = this.esc_html(value[key]);
								}
							}
						}
						if(typeof value === 'string') {

							value = this.esc_html(value);
						}

						if(!field_view) {

							// Edit
							field_mask = '#field';
							field_html = this.get_field_html_single(field, value, true, section_repeatable_index);

						} else {

							// Format array values
							if(typeof value === 'object') {

								var value_html = '';
								var value_index = 0;

								for(var key in value) {

									if(!value.hasOwnProperty(key)) { continue; }

									if(typeof value[key] === 'string') {

										// Already HTML encoded above
										value_html += ((value_index > 0) ? '<br />' : '') + value[key];
									}

									value_index++;
								}

								value = value_html;
							}

							// Blank values
							if(field_html === false) { field_html = (value == '') ? '-' : value; }
						}

						// Parse and add field
						var field_mask_values = {'field': field_html};

						fieldset_html += this.mask_parse(field_mask, field_mask_values);

						fieldset_html += '</div>'

						// Mark submit meta as processed
						if(typeof submit.meta[field_name] === 'object') {

							submit.meta[field_name].processed = true;
						}

						// Revert field type
						if(typeof field_type_old !== 'undefined') { field.type = field_type_old; }
					}

					// End of repeatable section
					if(section_repeatable_suffix !== false) {

						fieldset_html += '</fieldset>';
					}
				}

				if(fieldset_html != '') {

					sidebar_html += '<fieldset class="wsf-fieldset">' + fieldset_html + '</fieldset>';
				}
			}
		}

		if(view) {
			// Actions
			var sidebar_actions_html = this.sidebar_render_actions(submit);
			if(sidebar_actions_html !== false) { sidebar_html += sidebar_actions_html; }

			// Notes
			sidebar_html += this.sidebar_render_notes(submit);

		}

		sidebar_html += '</form>';

		// Next / Previous IDs
		var tbody = $('#wsf-submissions .wp-list-table tbody');

		var row_current = $('[data-id="' + this.esc_selector(submit.id) + '"]', tbody).first().closest('tr');

		var row_previous = row_current.prev();
		var row_id_previous = (row_previous.length) ? $('[data-action="wsf-view"]', row_previous).attr('data-id') : undefined;

		var row_next = row_current.next();
		var row_id_next = (row_next.length) ? $('[data-action="wsf-view"]', row_next).attr('data-id') : undefined;

		// Build buttons - View
		var buttons_view = [

			{'class': 'wsf-button-primary', 'action': 'wsf-sidebar-edit', 'label': this.language('edit')},
			{'action': 'wsf-sidebar-print', 'label': this.language('print')},
			{'action': 'wsf-sidebar-close', 'label': this.language('close')},
			{'action': 'wsf-sidebar-view', 'right': true, 'id': row_id_previous, 'label': this.language('previous'), 'disabled': (row_id_previous === undefined)},
			{'action': 'wsf-sidebar-view', 'id': row_id_next, 'label': this.language('next'), 'disabled': (row_id_next === undefined)}
		];

		// Build buttons - Edit
		var buttons_edit = [

			{'class': 'wsf-button-primary', 'action': 'wsf-sidebar-save', 'label': this.language('save')},
			{'class': '', 'action': 'wsf-sidebar-cancel', 'label': this.language('cancel')},
			{'class': 'wsf-button-danger', 'right': true, 'action': 'wsf-sidebar-delete', 'label': this.language('trash')},
		];

		// Footer
		var sidebar_html_buttons = this.sidebar_buttons_html(view ? buttons_view : buttons_edit);

		// Push HTML to sidebar inner
		sidebar_outer_obj.html('<div class="wsf-sidebar-resize"></div>');
		sidebar_outer_obj.append(sidebar_html_title);
		sidebar_outer_obj.append(sidebar_html_info);
		sidebar_outer_obj.append(sidebar_html);
		sidebar_outer_obj.append(sidebar_html_buttons);

		// Populate submit ID
		$('#wsf-sidebar-submit .wsf-sidebar-header code').html(this.language('id') + ': ' + submit.id);

		var sidebar_inner_obj = $('.wsf-sidebar-inner', sidebar_outer_obj);

		// Button events
		if(view) {

			// Previous / Next
			$('[data-action="wsf-sidebar-view"]', sidebar_outer_obj).on('click', function() {

				var id = $(this).attr('data-id');
				if(typeof id !== 'undefined') { $.WS_Form.this.submit_render(id, true); }

				// Reset popovers
				$.WS_Form.this.popover_reset();
			});

			// Edit
			$('[data-action="wsf-sidebar-edit"]', sidebar_outer_obj).on('click', function() {

				$.WS_Form.this.submit_render(submit.id, false);

				// Reset popovers
				$.WS_Form.this.popover_reset();
			});

			// Print
			$('[data-action="wsf-sidebar-print"]', sidebar_outer_obj).on('click', function() {

				window.print();
			});

			// Repost
			$('[data-action="wsf-submit-action-repost"]', sidebar_outer_obj).on('click', function() {

				var ws_this = $(this);

				var obj_action = $(this).closest('tr');

				var buttons = [

					{label:$.WS_Form.this.language('cancel'), action:'wsf-cancel'},
					{label:$.WS_Form.this.language('repost'), action:'wsf-confirm', class:'wsf-button-danger'}
				];

				$.WS_Form.this.popover($.WS_Form.this.language('confirm_action_repost'), buttons, obj_action, function() {

					// Animate
					ws_this.addClass('wsf-api-method-calling');

					// Params
					var params = {

						id: 			$.WS_Form.this.form_id,
						action_index: 	ws_this.attr('data-submit-action-index')
					};

					// Make API call
					$.WS_Form.this.api_call('submit/' + submit.id + '/action/', 'POST', params, function(response) {

						// Success
						ws_this.removeClass('wsf-api-method-calling');

						if(typeof response.data === 'undefined') { return false; }

						// Process logs
						if((typeof response.data.logs !== 'undefined') && response.data.logs.length) {

							var log_message = response.data.logs.join('<br />');
							$.WS_Form.this.message(log_message, true, 'notice-success'); 
						}

						// Process errors
						if((typeof response.data.errors !== 'undefined') && response.data.errors.length) {

							var error_message = response.data.errors.join('<br />');
							$.WS_Form.this.message(error_message, true, 'notice-error'); 
						}

					}, function() {

						// Error
						ws_this.removeClass('wsf-api-method-calling');

					}, false, true);	// Bypass loader
				});

				obj_action.siblings('tr.wsf-ui-cancel').removeClass('wsf-ui-cancel');
			});

			// Toggle submit action row
			$('[data-toggle]', sidebar_outer_obj).on('click', function() {

				$(this).attr('data-status', $(this).attr('data-status') == 'on' ? '' : 'on');
				var toggle_id = $(this).attr('data-toggle');
				$('#' + toggle_id).toggle();
			});

		} else {

			// Save
			$('[data-action="wsf-sidebar-save"]', sidebar_outer_obj).on('click', function() {

				$.WS_Form.this.submit_button_save(submit_scratch);
			});

			// Trash
			$('[data-action="wsf-sidebar-delete"]', sidebar_outer_obj).on('click', function() {

				$('#ws-form-action').val('wsf-delete');
				$('#ws-form-submit-id').val(submit_scratch.id);
				$('#ws-form-action-do').trigger('submit');
			});

			// Cancel
			$('[data-action="wsf-sidebar-cancel"]', sidebar_outer_obj).on('click', function() {

				$.WS_Form.this.submit_button_cancel(submit_scratch);
			});

			// Set up key shortcuts
			$.WS_Form.this.keydown[27] = {'function': function() { $.WS_Form.this.submit_button_cancel(submit_scratch); }, 'ctrl_key': false};
			$.WS_Form.this.keydown[83] = {'function': function() { $.WS_Form.this.submit_button_save(submit_scratch); }, 'ctrl_key': true};

		}

		// Close (header X + footer Close) — view and edit
		$('[data-action="wsf-sidebar-close"]', sidebar_outer_obj).on('click', function() {

			$.WS_Form.this.submit_sidebar_close();
		});

		// Notes events
		this.sidebar_notes_events(sidebar_outer_obj, submit);

		// Turn off loader
		this.loader_off();

		// Show sidebar
		$('#wsf-sidebar-submit').removeClass('wsf-sidebar-closed').addClass('wsf-sidebar-open');
		$('#wpcontent').removeClass('wsf-sidebar-closed').addClass('wsf-sidebar-open');

		// Keep URL hash in sync with open submission
		if(window.history && window.history.replaceState) {

			window.history.replaceState(null, document.title, window.location.pathname + window.location.search + '#' + submit.id);

		} else {

			window.location.hash = String(submit.id);
		}

		// Lock background scroll on mobile / tablet (matches mobile_min_width)
		if(!window.matchMedia('(min-width: ' + this.mobile_min_width + ')').matches) {

			$('html').css({'overflow':'hidden'});
			$('body').css({'overflow':'hidden','-webkit-overflow-scrolling':'touch'});
		}

		// Expand / contract
		this.sidebar_expand_contract_init();
	}

	// Submit - Sidebar - Close
	$.WS_Form.prototype.submit_sidebar_close = function() {

		$('#wsf-sidebar-submit').removeClass('wsf-sidebar-open').addClass('wsf-sidebar-closed');
		$('#wpcontent').removeClass('wsf-sidebar-open').addClass('wsf-sidebar-closed');

		// Clear hash so returning to the list does not reopen this submission
		if(window.history && window.history.replaceState) {

			window.history.replaceState(null, document.title, window.location.pathname + window.location.search);

		} else if(window.location.hash) {

			window.location.hash = '';
		}

		// Unlock background scroll on mobile / tablet
		if(!window.matchMedia('(min-width: ' + this.mobile_min_width + ')').matches) {

			$('html').css({'overflow':''});
			$('body').css({'overflow':'','-webkit-overflow-scrolling':''});
		}

		// Reset popovers
		this.popover_reset();
	}

	// Submit - Save
	$.WS_Form.prototype.submit_button_save = function(submit_scratch) {

		// Build form data
		var form_submit_obj = $('#ws-form-submit');
		var form_data = new FormData(form_submit_obj[0]);

		// Update submit meta data
		for(var meta_key in submit_scratch.meta) {

			if(!submit_scratch.meta.hasOwnProperty(meta_key)) { continue; }

			// Only process field meta
			if(meta_key.indexOf(this.field_name_prefix) == -1) { continue; }

			// If meta data contains data from a delete field, skip it
			if(typeof submit_scratch.meta[meta_key].value === 'undefined') { continue; }

			// Check if repeatable
			var section_repeatable_index = submit_scratch.meta[meta_key].repeatable_index;

			// Get field name
			var field_id = submit_scratch.meta[meta_key].id
			var field_name = this.field_name_prefix + field_id + (section_repeatable_index ? '[' + section_repeatable_index + ']' : '');

			// Get value from form data and assign to submit meta value
			var meta_value = (form_data.get(field_name) !== null) ? form_data.get(field_name) : (form_data.getAll(field_name + '[]') ? form_data.getAll(field_name + '[]') : '');

			submit_scratch.meta[meta_key].value = meta_value;

			// Removed processed references
			delete(submit_scratch.meta[meta_key].processed);
		}

		// Push to API
		var params = {

			id :			this.form_id,
			submit_id : 	submit_scratch.id,
			submit : 		submit_scratch
		};

		// Call AJAX request
		this.api_call('submit/' + submit_scratch.id + '/put/', 'POST', params, function(response) {

			// Reload
			location.reload();
		});
	}

	// Submit - Cancel
	$.WS_Form.prototype.submit_button_cancel = function(submit_scratch) {

		// Clear keyup functions
		$.WS_Form.this.keydown = [];

		// View submit
		$.WS_Form.this.submit_render(submit_scratch.id, true);
	}

	// Submit - Notes HTML
	$.WS_Form.prototype.sidebar_render_notes = function(submit) {

		var notes = (typeof submit.notes !== 'undefined' && Array.isArray(submit.notes)) ? submit.notes : [];

		var sidebar_notes_html = "<fieldset class=\"wsf-fieldset wsf-submit-notes\">\n";
		sidebar_notes_html += '<h3>' + this.language('submit_notes') + "</h3>\n";

		sidebar_notes_html += '<div class="wsf-submit-notes-list">';

		if(notes.length === 0) {

			sidebar_notes_html += '<div class="wsf-submit-notes-empty">' + this.language('submit_notes_empty') + '</div>';

		} else {

			for(var note_index in notes) {

				if(!notes.hasOwnProperty(note_index)) { continue; }

				sidebar_notes_html += this.sidebar_render_note_html(notes[note_index]);
			}
		}

		sidebar_notes_html += '</div>';

		sidebar_notes_html += '<div class="wsf-submit-notes-add">';
		sidebar_notes_html += '<textarea class="wsf-field" id="wsf-submit-note-content" rows="3" placeholder="' + this.esc_attr(this.language('submit_notes_placeholder')) + '"></textarea>';
		sidebar_notes_html += '<button type="button" class="wsf-button wsf-button-primary wsf-button-small" data-action="wsf-submit-note-add">' + this.language('submit_notes_add') + '</button>';
		sidebar_notes_html += '</div>';

		sidebar_notes_html += "</fieldset>\n";

		return sidebar_notes_html;
	}

	// Submit - Single note HTML
	$.WS_Form.prototype.sidebar_render_note_html = function(note) {

		if((typeof note !== 'object') || (note === null)) { return ''; }

		var note_id = (typeof note.id !== 'undefined') ? note.id : 0;
		var note_content = (typeof note.content !== 'undefined') ? String(note.content) : '';
		var note_date = (typeof note.date_added_wp !== 'undefined') ? String(note.date_added_wp) : '';
		var note_user = (typeof note.user_display_name !== 'undefined') ? String(note.user_display_name) : '';
		var note_meta = this.sidebar_note_meta_normalize(note);
		var note_locked = (typeof note.locked !== 'undefined') && !!note.locked;

		var sidebar_note_html = '<div class="wsf-submit-note' + (note_locked ? ' wsf-submit-note-locked' : '') + '" data-id="' + this.esc_attr(note_id) + '"' + (note_locked ? ' data-locked="1"' : '') + '>';

		// Header (matches actions table th styling)
		sidebar_note_html += '<div class="wsf-submit-note-header">';
		sidebar_note_html += '<div class="wsf-submit-note-info">';
		if(note_date !== '') { sidebar_note_html += '<span class="wsf-submit-note-date">' + this.esc_html(note_date) + '</span>'; }
		if(note_user !== '') { sidebar_note_html += '<span class="wsf-submit-note-user" title="' + this.esc_attr(note_user) + '">' + this.esc_html(note_user) + '</span>'; }
		sidebar_note_html += '</div>';
		if(!note_locked) {

			sidebar_note_html += '<div class="wsf-submit-note-actions">';
			sidebar_note_html += '<div data-action="wsf-submit-note-edit"' + this.esc_attr_tooltip(this.language('edit'), 'top-right') + '>' + this.svg('edit') + '</div>';
			sidebar_note_html += '<div data-action="wsf-submit-note-delete"' + this.esc_attr_tooltip(this.language('delete'), 'top-right') + '>' + this.svg('delete') + '</div>';
			sidebar_note_html += '</div>';
		}
		sidebar_note_html += '</div>';

		// Body (bordered note content)
		sidebar_note_html += '<div class="wsf-submit-note-body">';
		sidebar_note_html += '<div class="wsf-submit-note-view">';
		if(note_content !== '') {

			sidebar_note_html += '<div class="wsf-submit-note-content">' + this.esc_html(note_content).replace(/\n/g, '<br />') + '</div>';
		}
		sidebar_note_html += this.sidebar_render_note_meta(note_meta.values);
		sidebar_note_html += this.sidebar_render_note_buttons(note_meta.buttons);
		sidebar_note_html += '</div>';

		if(!note_locked) {

			sidebar_note_html += '<div class="wsf-submit-note-edit" style="display:none;">';
			sidebar_note_html += '<textarea class="wsf-field" rows="3">' + this.esc_html(note_content, true) + '</textarea>';
			sidebar_note_html += '<div class="wsf-submit-note-edit-buttons">';
			sidebar_note_html += '<button type="button" class="wsf-button wsf-button-primary wsf-button-small" data-action="wsf-submit-note-save">' + this.language('save') + '</button> ';
			sidebar_note_html += '<button type="button" class="wsf-button wsf-button-small" data-action="wsf-submit-note-cancel">' + this.language('cancel') + '</button>';
			sidebar_note_html += '</div>';
			sidebar_note_html += '</div>';
		}
		sidebar_note_html += '</div>';

		sidebar_note_html += '</div>';

		return sidebar_note_html;
	}

	// Submit - Note meta normalize ({ values, buttons })
	$.WS_Form.prototype.sidebar_note_meta_normalize = function(note) {

		var empty_meta = { values: {}, buttons: [] };

		if((typeof note !== 'object') || (note === null)) { return empty_meta; }

		var note_meta = ((typeof note.meta !== 'undefined') && (note.meta !== null) && (note.meta !== '')) ? note.meta : {};

		if(typeof note_meta === 'string') {

			try {

				note_meta = JSON.parse(note_meta);

			} catch(e) {

				return empty_meta;
			}
		}

		if((typeof note_meta !== 'object') || (note_meta === null) || Array.isArray(note_meta)) {

			return empty_meta;
		}

		var values = ((typeof note_meta.values === 'object') && (note_meta.values !== null) && !Array.isArray(note_meta.values)) ? note_meta.values : {};
		var buttons = Array.isArray(note_meta.buttons) ? note_meta.buttons : [];

		return { values: values, buttons: buttons };
	}

	// Submit - Note meta HTML
	$.WS_Form.prototype.sidebar_render_note_meta = function(note_values) {

		if((typeof note_values !== 'object') || (note_values === null)) { return ''; }

		var keys = Object.keys(note_values);
		if(keys.length === 0) { return ''; }

		var html = '<div class="wsf-submit-note-meta">';

		for(var key_index in keys) {

			if(!keys.hasOwnProperty(key_index)) { continue; }

			var key = keys[key_index];
			var value = note_values[key];
			if((value === null) || (typeof value === 'undefined')) { continue; }
			if((typeof value === 'object')) { value = JSON.stringify(value); }

			html += '<div class="wsf-submit-note-meta-item">';
			html += '<div class="wsf-submit-note-meta-label">' + this.esc_html(String(key)) + '</div>';
			html += '<div class="wsf-submit-note-meta-value">' + this.esc_html(String(value)) + '</div>';
			html += '</div>';
		}

		html += '</div>';

		return html;
	}

	// Submit - Note buttons HTML
	$.WS_Form.prototype.sidebar_render_note_buttons = function(note_buttons) {

		if(!Array.isArray(note_buttons) || (note_buttons.length === 0)) { return ''; }

		var buttons_html = '';

		for(var button_index = 0; button_index < note_buttons.length; button_index++) {

			var button = note_buttons[button_index];
			if((typeof button !== 'object') || (button === null)) { continue; }

			var url = (typeof button.url !== 'undefined') ? String(button.url) : '';
			var label = (typeof button.label !== 'undefined') ? String(button.label) : '';
			if((url === '') || (label === '')) { continue; }

			var type = (typeof button.type !== 'undefined') ? String(button.type) : 'primary';
			if((type !== 'primary') && (type !== 'secondary')) { type = 'primary'; }

			var target = (typeof button.target !== 'undefined') ? String(button.target) : '';
			var button_class = 'button' + ((type === 'primary') ? ' button-primary' : '');

			buttons_html += '<a href="' + this.esc_attr(url) + '" class="' + button_class + '"';
			if(target !== '') {

				buttons_html += ' target="' + this.esc_attr(target) + '"';
				if(target === '_blank') {

					buttons_html += ' rel="noopener noreferrer"';
				}
			}
			buttons_html += '>' + this.esc_html(label) + '</a>';
		}

		if(buttons_html === '') { return ''; }

		return '<div class="wsf-submit-note-buttons">' + buttons_html + '</div>';
	}

	// Submit - Notes events (delegated for in-place AJAX updates)
	$.WS_Form.prototype.sidebar_notes_events = function(sidebar_outer_obj, submit) {

		var ws_this = this;
		var notes_obj = $('.wsf-submit-notes', sidebar_outer_obj);
		var notes_list_obj = $('.wsf-submit-notes-list', notes_obj);

		if(!notes_obj.length) { return; }

		// Keep submit.notes in sync
		if((typeof submit.notes === 'undefined') || !Array.isArray(submit.notes)) {

			submit.notes = [];
		}

		// Add note
		notes_obj.off('click.wsfSubmitNoteAdd').on('click.wsfSubmitNoteAdd', '[data-action="wsf-submit-note-add"]', function() {

			var content = String($('#wsf-submit-note-content', notes_obj).val() || '').trim();
			if(content === '') { return; }

			var button_obj = $(this);
			if(button_obj.hasClass('wsf-api-method-calling')) { return; }
			button_obj.addClass('wsf-api-method-calling').prop('disabled', true);

			ws_this.api_call('submit/' + submit.id + '/note/', 'POST', {

				content: content,
				meta: {}

			}, function(response) {

				button_obj.removeClass('wsf-api-method-calling').prop('disabled', false);

				if((typeof response === 'undefined') || (typeof response.data === 'undefined')) { return; }

				var note = response.data;

				$('.wsf-submit-notes-empty', notes_list_obj).remove();

				var note_new_obj = $(ws_this.sidebar_render_note_html(note)).hide();
				notes_list_obj.append(note_new_obj);
				note_new_obj.fadeIn(150);

				$('#wsf-submit-note-content', notes_obj).val('').trigger('focus');

				submit.notes.push(note);

				// Reset popovers / tooltips for new controls
				ws_this.popover_reset();

			}, function() {

				button_obj.removeClass('wsf-api-method-calling').prop('disabled', false);

			}, false, true);
		});

		// Edit note
		notes_obj.off('click.wsfSubmitNoteEdit').on('click.wsfSubmitNoteEdit', '[data-action="wsf-submit-note-edit"]', function() {

			var note_obj = $(this).closest('.wsf-submit-note');
			if(note_obj.attr('data-locked') === '1') { return; }

			var textarea_obj = $('textarea', note_obj);
			textarea_obj.data('wsf-original', textarea_obj.val());

			$('.wsf-submit-note-view', note_obj).hide();
			$('.wsf-submit-note-edit', note_obj).show();
			$('.wsf-submit-note-actions', note_obj).hide();
			textarea_obj.trigger('focus');
		});

		// Cancel edit
		notes_obj.off('click.wsfSubmitNoteCancel').on('click.wsfSubmitNoteCancel', '[data-action="wsf-submit-note-cancel"]', function() {

			var note_obj = $(this).closest('.wsf-submit-note');
			var textarea_obj = $('textarea', note_obj);
			var original = textarea_obj.data('wsf-original');
			if(typeof original !== 'undefined') { textarea_obj.val(original); }

			$('.wsf-submit-note-edit', note_obj).hide();
			$('.wsf-submit-note-view', note_obj).show();
			$('.wsf-submit-note-actions', note_obj).show();
		});

		// Save note
		notes_obj.off('click.wsfSubmitNoteSave').on('click.wsfSubmitNoteSave', '[data-action="wsf-submit-note-save"]', function() {

			var note_obj = $(this).closest('.wsf-submit-note');
			if(note_obj.attr('data-locked') === '1') { return; }

			var note_id = note_obj.attr('data-id');
			var content = String($('textarea', note_obj).val() || '');
			var button_obj = $(this);
			if(button_obj.hasClass('wsf-api-method-calling')) { return; }
			button_obj.addClass('wsf-api-method-calling').prop('disabled', true);

			ws_this.api_call('submit/' + submit.id + '/note/' + note_id + '/put/', 'POST', {

				content: content

			}, function(response) {

				button_obj.removeClass('wsf-api-method-calling').prop('disabled', false);

				if((typeof response === 'undefined') || (typeof response.data === 'undefined')) { return; }

				var note = response.data;
				var note_html = ws_this.sidebar_render_note_html(note);
				note_obj.replaceWith(note_html);

				// Update cached note
				for(var note_index in submit.notes) {

					if(!submit.notes.hasOwnProperty(note_index)) { continue; }
					if(String(submit.notes[note_index].id) === String(note.id)) {

						submit.notes[note_index] = note;
						break;
					}
				}

				ws_this.popover_reset();

			}, function() {

				button_obj.removeClass('wsf-api-method-calling').prop('disabled', false);

			}, false, true);
		});

		// Delete note
		notes_obj.off('click.wsfSubmitNoteDelete').on('click.wsfSubmitNoteDelete', '[data-action="wsf-submit-note-delete"]', function() {

			var note_obj = $(this).closest('.wsf-submit-note');
			if(note_obj.attr('data-locked') === '1') { return; }

			var note_id = note_obj.attr('data-id');
			var button_obj = $(this);

			var buttons = [

				{label: ws_this.language('cancel'), action: 'wsf-cancel'},
				{label: ws_this.language('delete'), action: 'wsf-confirm', class: 'wsf-button-danger'}
			];

			ws_this.popover(ws_this.language('submit_notes_confirm_delete'), buttons, note_obj, function() {

				if(button_obj.hasClass('wsf-api-method-calling')) { return; }
				button_obj.addClass('wsf-api-method-calling');

				ws_this.api_call('submit/' + submit.id + '/note/' + note_id + '/delete/', 'POST', false, function() {

					button_obj.removeClass('wsf-api-method-calling');

					note_obj.fadeOut(150, function() {

						$(this).remove();

						if($('.wsf-submit-note', notes_list_obj).length === 0) {

							notes_list_obj.html('<div class="wsf-submit-notes-empty">' + ws_this.language('submit_notes_empty') + '</div>');
						}
					});

					// Update cached notes
					submit.notes = submit.notes.filter(function(note) {

						return String(note.id) !== String(note_id);
					});

					ws_this.popover_reset();

				}, function() {

					button_obj.removeClass('wsf-api-method-calling');

				}, false, true);
			});
		});
	}

	// Submit - Actions HTML
	$.WS_Form.prototype.sidebar_render_actions = function(submit) {

		// Get actions
		if(typeof submit.actions === 'undefined') { return false; }
		var submit_actions = submit.actions;

		if(submit_actions === false) { return false; }
		if(submit_actions.length == 0) { return false; }

		// Build actions HTML
		var sidebar_actions_html = "<fieldset id=\"wsf-submit-sctions\" class=\"wsf-fieldset\">\n";

		sidebar_actions_html += '<h3>' + this.language('submit_actions') + "</h3>\n";
		sidebar_actions_html += '<div class="wsf-field-wrapper">';
		sidebar_actions_html += '<div class="wsf-table-outer">';
		sidebar_actions_html += "<table>\n";

		// Header row
		sidebar_actions_html += '<thead><tr>';
		sidebar_actions_html += '<th width="16" style="text-align: center;">' + this.language('submit_actions_column_index') + '</th>';
		sidebar_actions_html += '<th>' + this.language('submit_actions_column_action') + '</th>';
		sidebar_actions_html += '<th></th>';
		sidebar_actions_html += '<th></th>';
		sidebar_actions_html += '<th></th>';
		sidebar_actions_html += '<th></th>';
		sidebar_actions_html += "</tr></thead>\n<tbody>\n";

		// Run through each action
		for(var submit_action_index in submit_actions) {

			if(!submit_actions.hasOwnProperty(submit_action_index)) { continue; }

			// Save logged action data
			var submit_action_index = parseInt(submit_action_index, 10);
			var submit_action = submit_actions[submit_action_index];
			var submit_action_id = submit_action.id;
			var submit_action_label = submit_action.label;
			var submit_action_meta = submit_action.meta;

			// Check to see if the action is installed so we can extract more data
			var action_installed = (typeof $.WS_Form.actions[submit_action_id] !== 'undefined');
			var action = (action_installed) ? $.WS_Form.actions[submit_action_id] : false;

			// Can report action?
			var action_can_repost = (typeof action.can_repost !== 'undefined') ? action.can_repost : false;

			// Get action meta HTML
			var sidebar_render_action_meta_html = this.sidebar_render_action_meta_html(action, submit_action);

			// Get action log HTML
			var sidebar_render_action_logs_html = this.sidebar_render_action_logs_html(submit_action, 'logs');

			// Get action error HTML
			var sidebar_render_action_errors_html = this.sidebar_render_action_logs_html(submit_action, 'errors');

			// Action row
			sidebar_actions_html += '<tr>';

			// Action column - Index
			sidebar_actions_html += '<td style="text-align: center;">' + (submit_action_index + 1) + '</td>';

			// Action column - Label 
			sidebar_actions_html += '<td>' + this.esc_html(submit_action_label) + '</td>';

			// Action column - Meta
			sidebar_actions_html += '<td data-icon>';

			if(sidebar_render_action_meta_html !== false) {

				sidebar_actions_html += '<div data-toggle="wsf-action-meta-' + this.esc_attr(submit_action_index) + '"' + this.esc_attr_tooltip(this.language('submit_actions_meta'), 'top-center') + '>' + this.svg('settings') + '</div>';
			}

			sidebar_actions_html += '</td><td data-icon>';

			// Action column - Logs
			if(sidebar_render_action_logs_html !== false) {

				sidebar_actions_html += '<div data-toggle="wsf-action-logs-' + this.esc_attr(submit_action_index) + '"' + this.esc_attr_tooltip(this.language('submit_actions_logs'), 'top-center') + '>' + this.svg('info-circle') + '</div>';
			}

			sidebar_actions_html += '</td><td data-icon>';

			// Action column - Errors
			if(sidebar_render_action_errors_html !== false) {

				sidebar_actions_html += '<div data-toggle="wsf-action-errors-' + this.esc_attr(submit_action_index) + '"' + this.esc_attr_tooltip(this.language('submit_actions_errors'), 'top-right') + '>' + this.svg('warning') + '</div>';
			}

			sidebar_actions_html += '</td><td data-icon>';

			// Action column - Repost
			if(action_can_repost) {

				sidebar_actions_html += '<div data-action="wsf-submit-action-repost" data-submit-action-index="' + this.esc_attr(submit_action_index) + '"' + this.esc_attr_tooltip(this.language('submit_actions_repost'), 'top-right') + '>' + this.svg('redo') + '</div>';
			}

			sidebar_actions_html += "</td></tr>\n";

			// Action meta
			if(sidebar_render_action_meta_html !== false) {

				sidebar_actions_html += '<tr id="wsf-action-meta-' + this.esc_attr(submit_action_index) + '" class="wsf-hidden-table-row"><td colspan="6" class="wsf-hidden-table-cell"><div>';
				sidebar_actions_html += sidebar_render_action_meta_html;
				sidebar_actions_html += '</div></td></tr>';
			}

			// Action logs
			if(sidebar_render_action_logs_html !== false) {

				sidebar_actions_html += '<tr id="wsf-action-logs-' + this.esc_attr(submit_action_index) + '" class="wsf-hidden-table-row"><td colspan="6" class="wsf-hidden-table-cell"><div>';
				sidebar_actions_html += sidebar_render_action_logs_html;
				sidebar_actions_html += '</div></td></tr>';
			}

			// Action errors
			if(sidebar_render_action_errors_html !== false) {

				sidebar_actions_html += '<tr id="wsf-action-errors-' + this.esc_attr(submit_action_index) + '" class="wsf-hidden-table-row"><td colspan="6" class="wsf-hidden-table-cell"><div>';
				sidebar_actions_html += sidebar_render_action_errors_html;
				sidebar_actions_html += '</div></td></tr>';
			}
		}

		sidebar_actions_html += "</tbody>\n</table>\n</div>\n</div>";

		sidebar_actions_html += '</fieldset>';

		return sidebar_actions_html;
	}

	// Submit - Action meta HTML
	$.WS_Form.prototype.sidebar_render_action_meta_html = function(action, submit_action) {

		var submit_action_id = submit_action.id;

		var action_meta_key_cache = this.get_action_meta_key_cache(action, submit_action_id);

		// Run through submit_action meta
		if(typeof submit_action.meta === 'undefined') { return false; }
		var submit_action_meta = submit_action.meta;

		if(submit_action_meta.length == 0) { return false; }

		var sidebar_action_meta_html = '<table>';

		// Header row
		sidebar_action_meta_html += '<thead><tr>';
		sidebar_action_meta_html += '<th>' + this.language('submit_actions_column_meta_label') + '</th>';
		sidebar_action_meta_html += '<th>' + this.language('submit_actions_column_meta_value') + '</th>';
		sidebar_action_meta_html += "</tr></thead>\n<tbody>\n";

		// Run through each submit_action_meta row
		for(var meta_key in submit_action_meta) {

			if(!submit_action_meta.hasOwnProperty(meta_key)) { continue; }

			// Get label (Use meta_key if not found)
			var meta_label = (typeof action_meta_key_cache[meta_key] !== 'undefined') ? action_meta_key_cache[meta_key].label : meta_key;

			// Process meta_value
			var meta_value = submit_action_meta[meta_key];

			// If it is an object, its likely a repeater field so render that as a table
			if(typeof meta_value === 'object') {

				if(typeof $.WS_Form.meta_keys[meta_key] === 'undefined') { continue; }
				var meta_config = $.WS_Form.meta_keys[meta_key];

				if(typeof meta_config.type === 'undefined') { continue; }
				var meta_type = meta_config.type;

				switch(meta_type) {

					case 'repeater' :

						var meta_value_repeater = '<table>';

						for(var meta_value_index in meta_value) {

							if(!meta_value.hasOwnProperty(meta_value_index)) { continue; }

							var meta_value_row = meta_value[meta_value_index];

							meta_value_repeater += '<tr>';

							for(var meta_value_row_index in meta_value_row) {

								if(!meta_value_row.hasOwnProperty(meta_value_row_index)) { continue; }

								var meta_value_column = meta_value_row[meta_value_row_index];

								meta_value_repeater += '<td>' + this.esc_html(meta_value_column) + '</td>';
							}

							meta_value_repeater += '</tr>';

						}
						meta_value_repeater += '</table>';

						meta_value = meta_value_repeater;

						break;

					default :

						// We don't have a case for processing this meta_type so output as JSON so it can be viewed
						meta_value = JSON.stringify(meta_value);
				}

			} else {

				meta_value = this.esc_html(meta_value);
			}

			sidebar_action_meta_html += '<tr><td>' + this.esc_html(meta_label) + '</td><td>' + ((meta_value != '') ? meta_value : '-') + '</td></tr>';
		} 

		sidebar_action_meta_html += "</tbody>\n</table>";

		return sidebar_action_meta_html;
	}

	// Submit - Action meta HTML
	$.WS_Form.prototype.sidebar_render_action_logs_html = function(submit_action, key) {

		// Run through submit_action log or error
		if(typeof submit_action[key] === 'undefined') { return false; }
		var submit_action_logs = submit_action[key];

		if(submit_action_logs.length == 0) { return false; }

		var sidebar_action_logs_html = '<table>';

		// Header row
		sidebar_action_logs_html += '<thead><tr>';
		sidebar_action_logs_html += '<th>' + this.language('submit_actions_column_' + key) + '</th>';
		sidebar_action_logs_html += "</tr></thead>\n<tbody>\n";

		// Run through each submit_action_meta row
		for(var meta_key in submit_action_logs) {

			if(!submit_action_logs.hasOwnProperty(meta_key)) { continue; }

			// Get message
			var message = submit_action_logs[meta_key];

			sidebar_action_logs_html += '<tr><td>' + this.esc_html(message) + '</td></tr>';
		} 

		sidebar_action_logs_html += "</tbody>\n</table>";

		return sidebar_action_logs_html;
	}

	// Submit - Action meta HTML
	$.WS_Form.prototype.get_action_meta_key_cache = function(action, action_id) {

		if(typeof action.fieldsets === 'undefined') { return []; }
		if(typeof action.fieldsets[action_id] === 'undefined') { return []; }

		return this.action_meta_key_cache_fieldset(action.fieldsets[action_id], []);
	}

	// Walk a fieldset and its children for action meta labels
	$.WS_Form.prototype.action_meta_key_cache_fieldset = function(fieldset, action_meta_key_cache) {

		if(typeof fieldset.meta_keys !== 'undefined') {

			for(var meta_key_index in fieldset.meta_keys) {

				if(!fieldset.meta_keys.hasOwnProperty(meta_key_index)) { continue; }

				var meta_key = fieldset.meta_keys[meta_key_index];

				if(typeof $.WS_Form.meta_keys[meta_key] === 'undefined') { continue; }
				var meta_key_config = $.WS_Form.meta_keys[meta_key];

				if(typeof meta_key_config.label === 'undefined') { continue; }

				action_meta_key_cache[meta_key] = {'label': meta_key_config.label};
			}
		}

		if(typeof fieldset.fieldsets !== 'undefined') {

			for(var fieldset_key in fieldset.fieldsets) {

				if(!fieldset.fieldsets.hasOwnProperty(fieldset_key)) { continue; }

				this.action_meta_key_cache_fieldset(fieldset.fieldsets[fieldset_key], action_meta_key_cache);
			}
		}

		return action_meta_key_cache;
	}

	// Render submit row
	$.WS_Form.prototype.submit_row_render = function(submit, field, label, type) {

		if(typeof submit[field] === 'undefined') { return; }
		if(typeof type === 'undefined') { type = 'default'; }

		// Preview?
		var preview = (typeof submit.preview !== 'undefined') ? submit.preview : false;

		var return_html = '<tr><th width="80">' + label + '</th><td>';

		switch(type) {

			// Status
			case 'status' :

				return_html += submit[field] + (preview ? (' (' + this.language('submit_preview') + ')') : '');
				break;

			// Duration in days, hours, minutes
			case 'duration' :

				if(parseInt(submit[field], 10) === 0) { return ''; }
				return_html += this.get_nice_duration(submit[field]);
				break;

			// User
			case 'user' :

				var user_id = parseInt(submit[field]);

				if((user_id === 0) || (typeof submit.user === 'undefined')) {

					return_html += '-';

				} else {

					var user_label = submit.user.display_name;

					return_html += '<a href="user-edit.php?user_id=' + user_id + '">' + this.esc_html(user_label) + '</a>';
				}

				break;

			default :

				return_html += submit[field];
		}

		return_html += '</td></tr>';

		return return_html;
	}

	// Generate random key
	$.WS_Form.prototype.key_generate = function(length) {

		if(typeof length === 'undefined') { length = 64; }

		var characters = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ!@#$%^&*()_+-=[]\\{}|;\':",./<>?';
		var key = '';

		for (var i = 0; i < 64; i++) {

			var rand = Math.round(Math.random() * characters.length);
			if(rand < 0) { rand = 0; }
			if(rand > (characters.length -1)) { rand = characters.length - 1; }
			key += characters[rand];
		}

		return key;
	}

	// Diagnostics
	$.WS_Form.prototype.diagnostics_open = function(refresh) {

		this.diagnostics_token = (this.diagnostics_token || 0) + 1;

		var token = this.diagnostics_token;

		this.diagnostics_bind();

		if(this.diagnostics_copy_timeout) {

			clearTimeout(this.diagnostics_copy_timeout);
			this.diagnostics_copy_timeout = null;
		}

		var copy_button = $('#wsf-diagnostics-modal [data-action="wsf-diagnostics-copy"]');

		if(copy_button.length && copy_button.attr('data-label-copy')) {

			copy_button.text(copy_button.attr('data-label-copy'));
		}

		$('#wsf-diagnostics-modal [data-action="wsf-diagnostics-copy"], #wsf-diagnostics-modal [data-action="wsf-diagnostics-download"]').prop('disabled', true);

		var queue = [];

		$('#wsf-diagnostics-results .wsf-diagnostics-row[data-diagnostics-run="1"]').each(function() {

			var row = $(this);

			queue.push({

				id: row.attr('data-check-id'),
				group: row.attr('data-diagnostics-group'),
				group_label: row.attr('data-group-label'),
				label: row.attr('data-check-label') || $('.wsf-diagnostics-name', row).text()
			});
		});

		for(var index = 0; index < queue.length; index++) {

			this.diagnostics_render({

				id: queue[index].id,
				group: queue[index].group,
				group_label: queue[index].group_label,
				label: queue[index].label,
				status: 'pending',
				message: ''
			});
		}

		$('#wsf-diagnostics-results').scrollTop(0);
		this.diagnostics_queue = queue;
		this.diagnostics_index = 0;
		this.diagnostics_modal.open();

		if(queue.length === 0) {

			this.diagnostics_progress(1, 1, this.language('diagnostics_done'), true);

			return;
		}

		this.diagnostics_next(token, !!refresh);
	}

	$.WS_Form.prototype.diagnostics_bind = function() {

		if(this.diagnostics_bound) { return; }

		this.diagnostics_bound = true;

		var ws_this = this;

		this.diagnostics_modal = new WS_Form_Modal({

			id: 'wsf-diagnostics-modal',
			on_close: function() {

				ws_this.diagnostics_token = (ws_this.diagnostics_token || 0) + 1;
			},
			on_action: function(action, button_obj, e) {

				if(action === 'wsf-diagnostics-again') {

					e.preventDefault();

					if(button_obj.prop('disabled')) { return; }

					var was_focused = document.activeElement === button_obj[0];

					ws_this.diagnostics_open(true);

					if(was_focused && ws_this.diagnostics_modal) {

						var close_btn = ws_this.diagnostics_modal.cancel_button_obj();

						if(close_btn.length && (typeof close_btn[0].focus === 'function')) {

							close_btn[0].focus();
						}
					}

				} else if(action === 'wsf-diagnostics-copy') {

					e.preventDefault();

					if(button_obj.prop('disabled')) { return; }

					ws_this.diagnostics_copy_report(button_obj);

				} else if(action === 'wsf-diagnostics-download') {

					e.preventDefault();

					if(button_obj.prop('disabled')) { return; }

					ws_this.diagnostics_download_report();
				}
			}
		});

		$('#wsf-diagnostics-results').on('click.wsf-diagnostics', '[data-diagnostics-fix]', function(e) {

			e.preventDefault();

			ws_this.diagnostics_fix($(this));
		});

		$('#wsf-diagnostics-results').on('click.wsf-diagnostics', '[data-diagnostics-retest]', function(e) {

			e.preventDefault();

			ws_this.diagnostics_retest($(this).attr('data-check-id'));
		});

		$('#wsf-diagnostics-results').on('click.wsf-diagnostics', 'button.wsf-diagnostics-summary', function() {

			var row = $(this).closest('.wsf-diagnostics-row');
			var open = !row.hasClass('wsf-diagnostics-open');

			row.toggleClass('wsf-diagnostics-open', open);
			$('.wsf-diagnostics-detail', row).prop('hidden', !open);
			$(this).attr('aria-expanded', open ? 'true' : 'false');
		});
	}

	$.WS_Form.prototype.diagnostics_close = function(reason) {

		if(this.diagnostics_modal && this.diagnostics_modal.is_open()) {

			this.diagnostics_modal.close(reason);

		} else {

			this.diagnostics_token = (this.diagnostics_token || 0) + 1;
		}
	}

	$.WS_Form.prototype.diagnostics_next = function(token, refresh) {

		var ws_this = this;
		var queue = this.diagnostics_queue || [];

		if(token !== this.diagnostics_token) { return; }

		if(this.diagnostics_index >= queue.length) {

			this.diagnostics_progress(queue.length, queue.length, this.diagnostics_summary(), true);

			return;
		}

		var check = queue[this.diagnostics_index];
		var status_text = this.language('diagnostics_checking_item', false, false);
		var group_label = check.group_label ? check.group_label : this.diagnostics_group_label(check.group);

		status_text = String(status_text).replace('%1$s', group_label);
		status_text = status_text.replace('%2$s', check.label);

		this.diagnostics_render({

			id: check.id,
			group: check.group,
			group_label: group_label,
			label: check.label,
			status: 'running',
			message: ''
		});

		this.diagnostics_progress(this.diagnostics_index, queue.length, status_text, false);

		var list = document.getElementById('wsf-diagnostics-results');
		var running_row = $('.wsf-diagnostics-row', $('#wsf-diagnostics-results')).filter(function() { return $(this).attr('data-check-id') === String(check.id); });

		if(list && running_row.length) {

			var list_rect = list.getBoundingClientRect();
			var row_rect = running_row[0].getBoundingClientRect();

			if(row_rect.bottom > (list_rect.bottom - 24)) {

				list.scrollTop += row_rect.bottom - list_rect.bottom + 24;

			} else if(row_rect.top < list_rect.top) {

				list.scrollTop -= list_rect.top - row_rect.top;
			}
		}

		this.api_call('form/' + this.form_id + '/diagnostics/', 'POST', {

			check_id: check.id,
			refresh: refresh ? 1 : 0

		}, function(response) {

			if(token !== ws_this.diagnostics_token) { return; }

			var checks = (response && response.data && Array.isArray(response.data.checks)) ? response.data.checks : [];

			if((checks.length === 0) && (check.id !== 'addons')) {

				ws_this.diagnostics_render({

					id: check.id,
					group: check.group,
					label: check.label,
					status: 'unavailable',
					message: ''
				});
			}

			for(var index = 0; index < checks.length; index++) {

				ws_this.diagnostics_render(checks[index]);
			}

			ws_this.diagnostics_index++;
			ws_this.diagnostics_next(token, refresh);

		}, function() {

			if(token !== ws_this.diagnostics_token) { return; }

			ws_this.diagnostics_render({

				id: check.id,
				group: check.group,
				label: check.label,
				status: 'unavailable',
				message: ''
			});

			ws_this.diagnostics_index++;
			ws_this.diagnostics_next(token, refresh);

		}, false, true, true);
	}

	$.WS_Form.prototype.diagnostics_announce = function(message) {

		var live_obj = $('#wsf-diagnostics-live');

		if(!live_obj.length) { return; }

		live_obj.text('');

		if(!message) { return; }

		setTimeout(function() {

			live_obj.text(String(message));

		}, 20);
	}

	$.WS_Form.prototype.diagnostics_progress = function(value, max, label, done) {

		if(max < 1) { max = 1; }

		var clamped = Math.max(0, Math.min(max, value));
		var pct = Math.max(0, Math.min(100, (clamped / max) * 100));
		var button = this.diagnostics_modal.primary_button_obj();

		$('#wsf-diagnostics-progress').attr({'aria-valuemax': String(max), 'aria-valuenow': String(clamped)});
		$('#wsf-diagnostics-progress-bar').css('width', pct + '%');
		$('#wsf-diagnostics-status').text(label);
		$('#wsf-diagnostics-count').text(clamped + ' / ' + max);
		button.prop('disabled', !done).text(this.language(done ? 'diagnostics_test_again' : 'diagnostics_running_label', false, false));
		$('#wsf-diagnostics-modal [data-action="wsf-diagnostics-copy"], #wsf-diagnostics-modal [data-action="wsf-diagnostics-download"]').prop('disabled', !done);

		if(done) {

			this.diagnostics_announce(label);

		} else if(clamped === 0) {

			this.diagnostics_announce(this.language('diagnostics_running_label', false, false));
		}
	}

	$.WS_Form.prototype.diagnostics_report_text = function() {

		var clean = function(val) {

			return String(val == null ? '' : val).replace(/[\r\n]+/g, ' ').trim();
		};

		var lines = [];
		var modal_title = clean($('#wsf-diagnostics-modal .wsf-modal-title h2').text()) || clean(this.language('diagnostics', false, false));
		var form_id_safe = parseInt(this.form_id, 10);
		var form_label = (this.form && this.form.label) ? clean(this.form.label) : '';
		var form_id_text = (form_id_safe > 0) ? clean(this.language('diagnostics_id', String(form_id_safe), false)) : '';
		var form_display = form_label ? (form_label + (form_id_text ? (' (' + form_id_text + ')') : '')) : (form_id_text || '-');
		var summary_parts = this.diagnostics_summary_parts();
		var summary_text = summary_parts.length ? clean(summary_parts.join(', ')) : clean($('#wsf-diagnostics-status').text());

		lines.push('## ' + modal_title);
		lines.push(clean(this.language('diagnostics_report_form', false, false)) + ': ' + form_display);

		if(summary_text !== '') {

			lines.push(clean(this.language('diagnostics_report_summary', false, false)) + ': ' + summary_text);
		}

		lines.push('');

		$('#wsf-diagnostics-results .wsf-diagnostics-group').each(function() {

			var group_obj = $(this);
			var group_title = clean($('.wsf-diagnostics-group-label', group_obj).first().text());
			var group_lines = [];

			$('.wsf-diagnostics-row', group_obj).each(function() {

				var row_obj = $(this);
				var status = row_obj.attr('data-status') || '';

				if(status === 'upgrade') { return; }

				var name = clean($('.wsf-diagnostics-name', row_obj).first().text()) || clean(row_obj.attr('data-check-label'));
				var state = clean($('.wsf-diagnostics-state', row_obj).first().text());

				if(!name) { return; }

				group_lines.push(name + (state ? (': ' + state) : ''));

				var message = clean($('.wsf-diagnostics-message', row_obj).first().text());

				if(message !== '') {

					group_lines.push('  ' + message);
				}

				$('dl.wsf-diagnostics-details > dt', row_obj).each(function() {

					var dt_obj = $(this);
					var dd_obj = dt_obj.next('dd');
					var detail_label = clean(dt_obj.text());
					var detail_value = dd_obj.length ? clean(dd_obj.text()) : '';

					if(detail_label && detail_value) {

						group_lines.push('  ' + detail_label + ': ' + detail_value);
					}
				});
			});

			if(group_lines.length) {

				if(group_title !== '') { lines.push('## ' + group_title); }

				lines = lines.concat(group_lines);
				lines.push('');
			}
		});

		return lines.join('\n').trim();
	}

	$.WS_Form.prototype.diagnostics_copy_report = function(button_obj) {

		var ws_this = this;
		var text = this.diagnostics_report_text();

		if(!text) { return; }

		var show_copied = function() {

			var label_copy = button_obj.attr('data-label-copy');
			var label_copied = button_obj.attr('data-label-copied');

			if(!label_copy || !label_copied) { return; }

			button_obj.text(label_copied);
			ws_this.diagnostics_announce(label_copied);

			if(ws_this.diagnostics_copy_timeout) {

				clearTimeout(ws_this.diagnostics_copy_timeout);
			}

			ws_this.diagnostics_copy_timeout = setTimeout(function() {

				button_obj.text(label_copy);
				ws_this.diagnostics_copy_timeout = null;

			}, 1800);
		};

		var copy_to_obj = $('<textarea></textarea>').prop('readonly', true).css({position: 'fixed', left: '-9999px', top: '0'});
		$('#wsf-diagnostics-modal').append(copy_to_obj);
		copy_to_obj.val(text);
		copy_to_obj[0].select();
		var copied = false;

		try {

			copied = document.execCommand('copy');

		} catch(e) {

			copied = false;
		}

		copy_to_obj.remove();

		if(button_obj && button_obj.length && (typeof button_obj[0].focus === 'function')) {

			button_obj[0].focus();
		}

		if(copied) {

			show_copied();

		} else if(navigator.clipboard && (typeof navigator.clipboard.writeText === 'function')) {

			navigator.clipboard.writeText(text).then(show_copied).catch(function() {});
		}
	}

	$.WS_Form.prototype.diagnostics_download_report = function() {

		var text = this.diagnostics_report_text();

		if(!text) { return; }

		var form_id_safe = parseInt(this.form_id, 10);
		var filename = (form_id_safe > 0) ? ('ws-form-diagnostics-report-' + form_id_safe + '.txt') : 'ws-form-diagnostics-report.txt';
		var blob = new Blob([text], {type: 'text/plain;charset=utf-8'});
		var url = (window.URL || window.webkitURL).createObjectURL(blob);
		var link_obj = document.createElement('a');
		link_obj.href = url;
		link_obj.download = filename;
		link_obj.rel = 'noopener';
		document.body.appendChild(link_obj);
		link_obj.click();
		document.body.removeChild(link_obj);
		(window.URL || window.webkitURL).revokeObjectURL(url);
	}

	$.WS_Form.prototype.diagnostics_summary_parts = function() {

		var rows = $('#wsf-diagnostics-results .wsf-diagnostics-row');
		var pass = rows.filter('[data-status="pass"]').length;
		var error = rows.filter('[data-status="error"], [data-status="fail"]').length;
		var warn = rows.filter('[data-status="warn"], [data-status="unavailable"]').length;
		var recommended = rows.filter('[data-status="recommended"]').length;
		var parts = [];

		if(pass) { parts.push(this.language('diagnostics_count_passed', String(pass), false)); }

		if(error === 1) { parts.push(this.language('diagnostics_count_error', '1', false)); }
		else if(error > 1) { parts.push(this.language('diagnostics_count_errors', String(error), false)); }

		if(warn === 1) { parts.push(this.language('diagnostics_count_warning', '1', false)); }
		else if(warn > 1) { parts.push(this.language('diagnostics_count_warnings', String(warn), false)); }

		if(recommended) { parts.push(this.language('diagnostics_count_recommended', String(recommended), false)); }

		return parts;
	}

	$.WS_Form.prototype.diagnostics_summary = function() {

		var parts = this.diagnostics_summary_parts();

		if(!parts.length) { return this.language('diagnostics_done', false, false); }

		return this.language('diagnostics_summary', parts.join(', '), false);
	}

	$.WS_Form.prototype.diagnostics_state_label = function(status) {

		switch(status) {

			case 'pass' : return this.language('diagnostics_passed', false, false);
			case 'recommended' : return this.language('diagnostics_recommended', false, false);
			case 'warn' : return this.language('diagnostics_warning', false, false);
			case 'error' :
			case 'fail' : return this.language('diagnostics_error', false, false);
			case 'unavailable' : return this.language('diagnostics_unavailable', false, false);
			case 'running' : return this.language('diagnostics_checking', false, false);
		}

		return this.language('diagnostics_waiting', false, false);
	}

	$.WS_Form.prototype.diagnostics_mark_html = function(status) {

		var svg = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">';

		if(status === 'pass') { return svg + '<path d="M20 6 9 17l-5-5"></path></svg>'; }
		if(status === 'recommended') { return svg + '<path d="M12 19v-9"></path><path d="M12 5h.01"></path></svg>'; }
		if((status === 'error') || (status === 'fail')) { return svg + '<path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg>'; }
		if((status === 'warn') || (status === 'unavailable')) { return svg + '<path d="M12 5v9"></path><path d="M12 19h.01"></path></svg>'; }
		if(status === 'running') { return '<span class="wsf-diagnostics-spinner"></span>'; }

		return '';
	}

	$.WS_Form.prototype.diagnostics_group_label = function(group) {

		switch(group) {

			case 'spam' : return this.language('diagnostics_group_spam');
			case 'email' : return this.language('diagnostics_group_email');
			case 'structure' : return this.language('diagnostics_group_structure');
			default : return this.language('diagnostics_addons');
		}
	}

	$.WS_Form.prototype.diagnostics_render = function(check) {

		if(!check || !check.id) { return; }

		var check_id = String(check.id);
		var detail_id = 'wsf-diagnostics-detail-' + check_id.replace(/[^a-zA-Z0-9_-]/g, '-');
		var check_label = check.label ? String(check.label) : '';
		var results_obj = $('#wsf-diagnostics-results');
		var group = check.group ? String(check.group) : 'addon';
		var group_label = check.group_label ? String(check.group_label) : String(this.diagnostics_group_label(group) || '');

		var group_obj = $('.wsf-diagnostics-group', results_obj).filter(function() { return $(this).attr('data-diagnostics-group') === group; });

		if(!group_obj.length) {

			results_obj.append('<div class="wsf-diagnostics-group" data-diagnostics-group="' + this.esc_attr(group) + '"><h3 class="wsf-diagnostics-group-label">' + this.esc_html(group_label) + '</h3></div>');
			group_obj = $('.wsf-diagnostics-group', results_obj).filter(function() { return $(this).attr('data-diagnostics-group') === group; });

		} else if(check.group_label) {

			$('.wsf-diagnostics-group-label', group_obj).first().text(group_label);
		}

		var existing = $('.wsf-diagnostics-row', results_obj).filter(function() { return $(this).attr('data-check-id') === check_id; });
		var ws_this = this;
		var place = function(html) {

			var active = document.activeElement;
			var had_focus = existing.length && active && existing[0].contains(active);
			var focus_retest = had_focus && $(active).is('[data-diagnostics-retest]');

			if(existing.length) {

				var old_group = existing.first().closest('.wsf-diagnostics-group');

				if(old_group.length && (old_group.attr('data-diagnostics-group') !== group)) {

					existing.first().remove();
					group_obj.append(html);

					if(!$('.wsf-diagnostics-row', old_group).length) { old_group.remove(); }

				} else {

					existing.first().replaceWith(html);
				}

			} else {

				group_obj.append(html);
			}

			if(had_focus) {

				var updated = $('.wsf-diagnostics-row', results_obj).filter(function() { return $(this).attr('data-check-id') === check_id; }).first();
				var focus_target = $();

				if(focus_retest) {

					focus_target = $('[data-diagnostics-retest]:not(:disabled)', updated).first();
				}

				if(!focus_target.length) {

					focus_target = $('button.wsf-diagnostics-summary', updated).first();
				}

				if(!focus_target.length && ws_this.diagnostics_modal) {

					focus_target = ws_this.diagnostics_modal.cancel_button_obj();
				}

				if(focus_target.length && (typeof focus_target[0].focus === 'function')) {

					focus_target[0].focus();
				}
			}
		};

		var status = check.status ? String(check.status) : 'unavailable';

		if(status === 'fail') { status = 'error'; }
		else if(status === 'warning') { status = 'warn'; }

		if(status === 'upgrade') {

			place('<div class="wsf-diagnostics-row" data-diagnostics-run="1" data-check-id="' + this.esc_attr(check_id) + '" data-check-label="' + this.esc_attr(check_label) + '" data-diagnostics-group="' + this.esc_attr(group) + '" data-group-label="' + this.esc_attr(group_label) + '" data-status="upgrade">' + this.sidebar_upgrade_html('diagnostics_email_upgrade', 'diagnostics_email') + '</div>');
			return;
		}

		var can_edit = $('#wsf-diagnostics-modal').attr('data-can-edit') === '1';
		var buttons = '';
		var fixes = [];
		var message = check.message ? String(check.message) : '';

		if(check.fix) { fixes.push(check.fix); }
		if(Array.isArray(check.fixes)) { fixes = fixes.concat(check.fixes); }

		for(var index = 0; index < fixes.length; index++) {

			var fix = fixes[index];

			if(!fix || !fix.type) { continue; }

			if((fix.type !== 'url') && !can_edit) { continue; }

			var fix_label = fix.label ? String(fix.label) : '';

			if(fix.type === 'url') {

				var fix_url = fix.url ? this.esc_url(String(fix.url)) : '';

				if(!fix_url) { continue; }

				buttons += '<a class="button" href="' + this.esc_attr(fix_url) + '">' + this.esc_html(fix_label) + '</a>';

				continue;
			}

			buttons += '<button type="button" class="button" data-diagnostics-fix="1" data-check-id="' + this.esc_attr(check_id) + '" data-fix="' + this.esc_attr(JSON.stringify(fix)) + '">' + this.esc_html(fix_label) + '</button>';
		}

		if(check.retest) {

			buttons += '<button type="button" class="button" data-diagnostics-retest="1" data-check-id="' + this.esc_attr(check_id) + '">' + this.esc_html(String(this.language('diagnostics_test_again', false, false) || '')) + '</button>';
		}

		var details_html = '';

		if(Array.isArray(check.details)) {

			var detail_items = '';

			for(var detail_index = 0; detail_index < check.details.length; detail_index++) {

				var detail = check.details[detail_index];

				if(!detail || !detail.label || !detail.value) { continue; }

				detail_items += '<dt>' + this.esc_html(String(detail.label)) + '</dt><dd>' + this.esc_html(String(detail.value)) + '</dd>';
			}

			if(detail_items !== '') {

				details_html = '<dl class="wsf-diagnostics-details">' + detail_items + '</dl>';
			}
		}

		var expandable = ((status === 'pass') || (status === 'recommended') || (status === 'warn') || (status === 'error') || (status === 'unavailable')) && ((message !== '') || (details_html !== '') || (buttons !== ''));
		var is_open = expandable && !!check.open;
		var summary = expandable ? 'button' : 'div';
		var summary_attr = expandable ? (' type="button" aria-expanded="' + (is_open ? 'true' : 'false') + '" aria-controls="' + this.esc_attr(detail_id) + '"') : '';
		var chevron = expandable ? '<svg class="wsf-diagnostics-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"></path></svg>' : '';
		var body_html = ((message !== '') ? '<p class="wsf-diagnostics-message">' + this.esc_html(message) + '</p>' : '') + details_html;
		var actions_html = (buttons !== '') ? '<div class="wsf-diagnostics-actions">' + buttons + '</div>' : '';

		place(

			'<div class="wsf-diagnostics-row' + (is_open ? ' wsf-diagnostics-open' : '') + '" data-diagnostics-run="1" data-check-id="' + this.esc_attr(check_id) + '" data-check-label="' + this.esc_attr(check_label) + '" data-diagnostics-group="' + this.esc_attr(group) + '" data-group-label="' + this.esc_attr(group_label) + '" data-status="' + this.esc_attr(status) + '">' +
				'<' + summary + ' class="wsf-diagnostics-summary"' + summary_attr + '>' +
					'<span class="wsf-diagnostics-mark" aria-hidden="true">' + this.diagnostics_mark_html(status) + '</span>' +
					'<span class="wsf-diagnostics-name">' + this.esc_html(check_label) + '</span>' +
					'<span class="wsf-diagnostics-state">' + this.esc_html(String(this.diagnostics_state_label(status) || '')) + '</span>' +
					chevron +
				'</' + summary + '>' +
				'<div id="' + this.esc_attr(detail_id) + '" class="wsf-diagnostics-detail"' + (is_open ? '' : ' hidden') + '><div class="wsf-diagnostics-body">' + body_html + '</div>' + actions_html + '</div>' +
			'</div>'
		);
	}

	$.WS_Form.prototype.diagnostics_fix = function(button_obj) {

		var fix_json = button_obj.attr('data-fix');
		var check_id = button_obj.attr('data-check-id');
		var fix;

		try {

			fix = JSON.parse(fix_json);

		} catch(e) {

			return;
		}

		if(!fix || !fix.type) { return; }

		if(fix.type === 'open_action') {

			this.diagnostics_close('action');

			if(typeof window.sidebar_action_open === 'function') {

				window.sidebar_action_open(this, this.form, button_obj);

				var target_row_id = parseInt(fix.row_id, 10);

				if(
					(target_row_id > 0) &&
					this.object_data_scratch &&
					this.object_data_scratch.meta &&
					this.object_data_scratch.meta.action &&
					Array.isArray(this.object_data_scratch.meta.action.groups) &&
					this.object_data_scratch.meta.action.groups[0] &&
					Array.isArray(this.object_data_scratch.meta.action.groups[0].rows)
				) {
					var action_rows = this.object_data_scratch.meta.action.groups[0].rows;

					for(var row_index = 0; row_index < action_rows.length; row_index++) {

						if(action_rows[row_index] && (parseInt(action_rows[row_index].id, 10) === target_row_id)) {

							$('#wsf-sidebar-action tr[data-index="' + row_index + '"] [data-action="wsf-data-grid-action-edit"]').first().trigger('click');
							break;
						}
					}
				}
			}

			return;
		}

		var ws_this = this;

		button_obj.prop('disabled', true);

		this.api_call('form/' + this.form_id + '/diagnostics/fix/', 'POST', {

			check_id: check_id,
			fix: fix

		}, function(response) {

			var checks = (response && response.data && Array.isArray(response.data.checks)) ? response.data.checks : [];

			for(var index = 0; index < checks.length; index++) {

				ws_this.diagnostics_render(checks[index]);
			}

			var queue = ws_this.diagnostics_queue || [];

			if(ws_this.diagnostics_index >= queue.length) {

				ws_this.diagnostics_progress(queue.length, queue.length, ws_this.diagnostics_summary(), true);
			}

			if(response && response.data && response.data.reload) {

				ws_this.api_call('form/' + ws_this.form_id + '/full/', 'GET', false, function(full_response) {

					if(full_response && full_response.form) {

						ws_this.form = full_response.form;
						ws_this.form_build();

						if(full_response.form.checksum) {

							ws_this.publish_render(full_response.form.checksum);
						}
					}

				}, false, false, true, true);
			}

		}, function() {

			button_obj.prop('disabled', false);

		}, false, true, true);
	}

	$.WS_Form.prototype.diagnostics_retest = function(check_id) {

		var ws_this = this;
		var token = this.diagnostics_token;
		var existing = $('.wsf-diagnostics-row', $('#wsf-diagnostics-results')).filter(function() { return $(this).attr('data-check-id') === String(check_id); });
		var row_group = existing.length ? existing.attr('data-diagnostics-group') : '';
		var row_group_label = existing.length ? existing.attr('data-group-label') : '';
		var row_label = existing.length ? (existing.attr('data-check-label') || $('.wsf-diagnostics-name', existing).text()) : '';

		if(existing.length) {

			this.diagnostics_render({

				id: check_id,
				group: row_group,
				group_label: row_group_label,
				label: row_label,
				status: 'running',
				message: ''
			});
		}

		$('#wsf-diagnostics-modal [data-action="wsf-diagnostics-copy"], #wsf-diagnostics-modal [data-action="wsf-diagnostics-download"]').prop('disabled', true);

		this.api_call('form/' + this.form_id + '/diagnostics/', 'POST', {

			check_id: check_id,
			refresh: 1

		}, function(response) {

			if(token !== ws_this.diagnostics_token) { return; }

			var checks = (response && response.data && Array.isArray(response.data.checks)) ? response.data.checks : [];

			for(var index = 0; index < checks.length; index++) {

				checks[index].open = true;
				ws_this.diagnostics_render(checks[index]);
			}

			var queue = ws_this.diagnostics_queue || [];

			if(ws_this.diagnostics_index >= queue.length) {

				ws_this.diagnostics_progress(queue.length, queue.length, ws_this.diagnostics_summary(), true);
			}

		}, function() {

			if(token !== ws_this.diagnostics_token) { return; }

			ws_this.diagnostics_render({

				id: check_id,
				group: row_group,
				group_label: row_group_label,
				label: row_label,
				status: 'unavailable',
				message: '',
				retest: true,
				open: true
			});

			var queue = ws_this.diagnostics_queue || [];

			if(ws_this.diagnostics_index >= queue.length) {

				ws_this.diagnostics_progress(queue.length, queue.length, ws_this.diagnostics_summary(), true);
			}

		}, false, true, true);
	}

	// API Call
	$.WS_Form.prototype.api_call = function(ajax_path, method, params, success_callback, error_callback, checksum_request, bypass_loader, bypass_form_processing, form_parse) {

		this.api_call_queue.push({

			'ajax_path':				ajax_path,
			'method':					method,
			'params':					params,
			'success_callback':			success_callback,
			'error_callback':			error_callback,
			'checksum_request':			checksum_request,
			'bypass_loader':			bypass_loader,
			'bypass_form_processing':	bypass_form_processing,
			'form_parse': 				form_parse
		});

		// Start API queue
		if(!this.api_call_queue_running) { this.api_call_process_next(); }
	}

	// API Call - Process
	$.WS_Form.prototype.api_call_process_next = function() {

		if(this.api_call_queue.length == 0) { this.api_call_queue_running = false; return false; }

		this.api_call_queue_running = true;

		var api_call = this.api_call_queue.shift();

		this.api_call_process(api_call.ajax_path, api_call.method, api_call.params, api_call.success_callback, api_call.error_callback, api_call.checksum_request, api_call.bypass_loader, api_call.bypass_form_processing, api_call.form_parse);
	}

	// API Call - Process
	$.WS_Form.prototype.api_call_process = function(ajax_path, method, params, success_callback, error_callback, checksum_request, bypass_loader, bypass_form_processing, form_parse) {

		// Defaults
		if(typeof method === 'undefined') { method = 'POST'; }
		if(typeof params === 'undefined') { params = false; }
		if(typeof success_callback === 'undefined') { success_callback = false; }
		if(typeof error_callback === 'undefined') { error_callback = false; }
		if(typeof checksum_request === 'undefined') { checksum_request = false; }
		if(typeof bypass_loader === 'undefined') { bypass_loader = false; }
		if(typeof bypass_form_processing === 'undefined') { bypass_form_processing = false; }
		if(typeof form_parse === 'undefined') { form_parse = false; }

		// Show loader
		if(!checksum_request && !bypass_loader) { this.loader_on(); }

		// Set form_id
		var data = {};
		if(this.form_id > 0) {

			if(params !== false) {

				data.data = JSON.stringify(params);
				data.data = this.mod_security_fix(data.data);
			}
			data.id = this.form_id;
			data.wsf_fti = this.get_object_meta_value(this.form, 'tab_index', 0);

		} else {

			if(params !== false) { data = params; }
		}

		// Set is admin
		data.wsf_fia = true;

		// Form parse (This is added in case we are requesting the form on the submission edit page where we need data sources to be processed)
		if(form_parse) {

			data.wsf_fp = true;
		}

		// NONCE
		data[ws_form_settings.wsf_nonce_field_name] = ws_form_settings.wsf_nonce;

		// Check permalinks
		if(ws_form_settings.use_rest_route) {

			var ajax_path_parts = ajax_path.split('?');
			ajax_path = encodeURIComponent(ajax_path_parts[0]) + (ajax_path_parts[1] ? '&' + ajax_path_parts[1] : '');
		}

		// Make AJAX request
		var url = ws_form_settings.url_ajax + ajax_path;

		var ajax_request = {

			method: method,

			url: url,

			beforeSend: function(xhr) {

				xhr.setRequestHeader('X-WP-Nonce', ws_form_settings.x_wp_nonce);
			},

			success: function(response) {

				// Reset checksum checking (Prevents form refreshing due to this API call)
				if(!checksum_request) { $.WS_Form.checksum = false; }

				if(!bypass_form_processing && (typeof response.form !== 'undefined')) {

					// Process checksum
					$.WS_Form.this.api_call_process_checksum(response);
				}

				// Build data cache if queue is now empty
				if($.WS_Form.this.api_call_queue.length == 0) {

					// If full form returned by API, load it
					if((typeof response.form_full !== 'undefined') && response.form_full) {

						$.WS_Form.this.form = response.form;
					}

					// Build data cache
					$.WS_Form.this.data_cache_build();
				}

				// Call success function
				if(typeof success_callback === 'function') { success_callback(response); } else { $.WS_Form.this.loader_off(); }

				// Save if we are using undo function (Called after success_callback to ensure response returned is in caches)
				if(!bypass_form_processing && (typeof response.history !== 'undefined')) {

					// Push to history stack
					$.WS_Form.this.history_push(response);
				}

				// Process next API call
				$.WS_Form.this.api_call_process_next();
			},

			error: function(response) {

				$.WS_Form.this.loader_off();

				// Process error
				$.WS_Form.this.api_call_error_handler(response, url, error_callback);

				// Process next API call
				$.WS_Form.this.api_call_process_next();
			}
		};

		if(data !== false) { ajax_request.data = data; }

		$.ajax(ajax_request);

		return this;
	};

	// API call - Process checksum
	$.WS_Form.prototype.api_call_process_checksum = function(response) {

		// Look for checksum
		if((typeof response.form !== 'undefined') && (typeof response.form.checksum !== 'undefined') && (typeof response.form.published_checksum !== 'undefined')) {

			// Save published checksum
			this.published_checksum = response.form.published_checksum;

			// List pages have no form object loaded
			if(typeof this.form === 'undefined') { return; }

			// Keep form checksums in sync when a partial form is returned
			this.form.checksum = response.form.checksum;
			this.form.published_checksum = response.form.published_checksum;

			// Keep publish date in sync when returned
			if(typeof response.form.date_publish !== 'undefined') {

				this.form.date_publish = response.form.date_publish;
			}
			if(typeof response.form.date_publish_wp !== 'undefined') {

				this.form.date_publish_wp = response.form.date_publish_wp;
			}

			// Partial publish response does not replace this.form
			if(typeof response.form.status !== 'undefined') {

				this.form.status = response.form.status;
			}

			// Render publish button
			this.publish_render(response.form.checksum);

			// Render history rollback control
			this.sidebar_form_history_rollback_render();
		}
	}

	// API call - Error handler
	$.WS_Form.prototype.api_call_error_handler = function(response, url, error_callback) {

		// Get response data
		var data = (typeof response.responseJSON !== 'undefined') ? response.responseJSON : false;

		// Get status
		var status = response.status;

		// Process response data
		if(data) {

			// Reload if REST cookie is invalid
			if(
				(typeof data !== 'undefined') &&
				(typeof data.code !== 'undefined') &&
				(data.code === 'rest_cookie_invalid_nonce')
			) {

				location.reload();
			}
		}

		// Data source errors show a detailed notice in their error callback
		var data_source_error = data && (typeof data.data_source_label !== 'undefined') && (typeof error_callback === 'function');

		// Process WS Form API error message
		if(!data_source_error) {

			if(data && data.error) {

				if(data.error_message) {

					if((data.error_message.indexOf('This style is locked.') !== -1) && this.style_is_locked()) { return; }

					this.error('error_api_call_' + status + '_message', data.error_message);

				} else {

					this.error('error_api_call_' + status, url);
				}

			} else {

				// Fallback
				this.error('error_api_call_' + status, url);
			}
		}

		// Call error call back
		if(typeof error_callback === 'function') {

			// Run error callback
			error_callback(data);

		}
	}

	// Publish button label from status and checksum
	$.WS_Form.prototype.publish_render = function(checksum) {

		// New form has no checksum yet. Leave the default Publish label disabled.
		if(checksum == '') { return false; }

		var button_obj = $('[data-action="wsf-publish"]');
		if(!button_obj.length) { return false; }

		var status = ((typeof this.form !== 'undefined') && (typeof this.form.status !== 'undefined')) ? this.form.status : 'draft';
		var in_sync = (status === 'publish') && (checksum == this.published_checksum);

		button_obj.text(this.language(in_sync ? 'publish' : 'publish_button', false, false)).prop('disabled', in_sync);
	}

	// Handle a log message (Disregard in admin)
	$.WS_Form.prototype.log = function(log_message) {}

	// Render an error message
	$.WS_Form.prototype.error = function(language_id, variable) {

		// Check for variable
		if(typeof variable == 'undefined') { variable = ''; }

		var message = this.language(language_id, variable, false, true).replace(/%s/g, variable);

		this.message(message, true, 'notice-error');
	}

	// Message
	$.WS_Form.prototype.message = function(message, dismissable, type, insert_after_header_end) {

		if(typeof dismissable == 'undefined') { dismissable = true; }
		if(typeof type == 'undefined') { type = 'notice-success'; }
		if(typeof insert_after_header_end == 'undefined') { insert_after_header_end = true; }

		// Build notice
		var notice = '<div class="notice wsf-notice ' + type + '"><p>' + message + '</p>' + (dismissable ? '<button type="button" class="notice-dismiss"><span class="screen-reader-text">' + this.language('dismiss', false, true, true) + '</span></button>' : '') + '</div>';
		notice.replace("\n", "<br />\n");

		// Append message to notice div
		if(insert_after_header_end) {

			var notice_obj = $(notice).insertAfter($('.wp-header-end'));

			// Button click event
			if(dismissable) {

				$('button', notice_obj).on('click', function() { $(this).closest('div').remove(); });
			}

		} else {

			return notice;
		}
	}

	// Sidebar - Form - Open
	window.sidebar_form_open = function(ws_this, obj_form, obj_button) {

		var obj_outer = $('#wsf-sidebar-form');

		// Edit the form settings (This function opens the object sidebar)
		ws_this.object_edit($('#wsf-form'));
	}

	// Sidebar - Form - Toggle
	window.sidebar_form_toggle = function(ws_this, obj_form, obj_button) {

		// Remove editing class
		$('#wsf-form').removeClass('wsf-editing');

		ws_this.sidebar_reset();
	}

	// Sidebar - Form - Close
	window.sidebar_form_close = function(ws_this, obj_form, obj_button) {

		// Remove editing class
		$('.wsf-form').removeClass('wsf-editing');
	}

	// Sidebar - Conditional - Open (LITE upgrade modal)
	window.sidebar_conditional_open = function(ws_this, obj_form, obj_button) {

		var sidebar_config = $.WS_Form.settings_form.sidebars.conditional;
		var kb_url = (typeof sidebar_config.kb_url !== 'undefined') ? sidebar_config.kb_url : '/knowledgebase/conditional-logic/';

		ws_this.confirm_modal(

			ws_this.language('conditional_upgrade_message', false, false),
			false,
			{
				title: ws_this.language('conditional'),
				confirm_label: ws_this.language('upgrade_to_pro'),
				confirm_url: ws_this.get_plugin_website_url('/pricing/', 'conditional'),
				cancel_label: ws_this.language('intro_learn_more'),
				cancel_url: ws_this.get_plugin_website_url(kb_url, 'conditional'),
				html: true
			}
		);
	}

	// Sidebar - Action - Open
	window.sidebar_action_open = function(ws_this, obj_form, obj_button) {

		var obj_outer = $('#wsf-sidebar-action');

		// Title
		var sidebar_config = $.WS_Form.settings_form.sidebars.action;

		// Knowledge base help lives in the footer
		obj_outer.html(ws_this.sidebar_title(ws_this.svg(sidebar_config.icon), sidebar_config.label, '', '', '', true));

		// Inner
		obj_outer.append('<div class="wsf-sidebar-inner"><fieldset class="wsf-fieldset"><div class="wsf-data-grid" data-object="form" data-id="' + ws_this.esc_attr(ws_this.form_id) + '" data-meta-key="action"></div></fieldset></div>');

		obj_outer.append(ws_this.sidebar_upgrade_html('action_upgrade', 'sidebar_action'));

		// Buttons (+ knowledge base help on the right)
		obj_outer.append(ws_this.sidebar_buttons_html(true, (typeof sidebar_config.kb_url !== 'undefined') ? sidebar_config.kb_url : false));

		// Get object data
		var object_data = ws_this.get_object_data('form', ws_this.form_id);

		// Create new object data that edits will be saved to
		ws_this.object_data_scratch = $.extend(true, {}, object_data); // Deep clone

		// Initialize action datagrid
		ws_this.sidebar_data_grids_init($('#wsf-sidebar-action'));

		// Baseline after grid init (init can normalize meta)
		ws_this.sidebar_meta_checksum_set('action');

		// Button - Save
		$('[data-action="wsf-sidebar-save"]', obj_outer).on('click', function() {

			ws_this.sidebar_action_save(false);
		});

		// Button - Save
		$('[data-action="wsf-sidebar-save-close"]', obj_outer).on('click', function() {

			ws_this.sidebar_action_save(true);
		});

		// Button - Cancel
		$('[data-action="wsf-sidebar-cancel"]', obj_outer).on('click', function() {

			ws_this.sidebar_reset();
		});

		// Set up key shortcuts
		$.WS_Form.this.keydown[27] = {'function': function() { ws_this.sidebar_reset(); }, 'ctrl_key': false};
		$.WS_Form.this.keydown[83] = {'function': function() { ws_this.sidebar_action_save(true); }, 'ctrl_key': true};

		// Expand / contract
		ws_this.sidebar_expand_contract_init();

		// Open actions sidebar
		ws_this.sidebar_open('action');
	}

	$.WS_Form.prototype.sidebar_action_save = function(close) {

		// Save in-memory edits into scratch
		this.action_save();

		// Clear keyup functions
		$.WS_Form.this.keydown = [];

		// Only PUT if action data changed (same idea as object_save checksum)
		if(this.sidebar_meta_checksum_changed('action')) {

			// Save to form
			this.form.meta.action = this.object_data_scratch.meta.action;

			// Build parameters
			var params = {

				form_id: 	this.form_id,
				form: 		this.object_data_scratch
			};

			// Saving notification
			$.WS_Form.this.saving_notification();

			// Call AJAX request
			this.api_call('form/' + this.form_id + '/put/', 'POST', params, function(response) {

				// Loader off
				$.WS_Form.this.loader_off();
			});

			// Update baseline
			this.sidebar_meta_checksum_set('action');
		}

		// Reset sidebar
		if(close) {

			// Reset sidebar
			this.sidebar_reset();
		}
	}

	// Sidebar meta checksum helpers (Conditions / Actions dirty check)
	$.WS_Form.prototype.sidebar_meta_checksum_set = function(meta_key) {

		if(
			(this.object_data_scratch === false) ||
			(typeof this.object_data_scratch.meta === 'undefined')
		) {

			this.sidebar_meta_checksum = false;
			return;
		}

		var meta_value = (typeof this.object_data_scratch.meta[meta_key] === 'undefined') ? null : this.object_data_scratch.meta[meta_key];
		this.sidebar_meta_checksum = JSON.stringify(meta_value);
	}

	$.WS_Form.prototype.sidebar_meta_checksum_changed = function(meta_key) {

		if(
			(this.object_data_scratch === false) ||
			(typeof this.object_data_scratch.meta === 'undefined') ||
			(this.sidebar_meta_checksum === false)
		) {

			return true;
		}

		var meta_value = (typeof this.object_data_scratch.meta[meta_key] === 'undefined') ? null : this.object_data_scratch.meta[meta_key];
		return JSON.stringify(meta_value) !== this.sidebar_meta_checksum;
	}

	// Score
	$.WS_Form.prototype.score = function (input, word, fuzziness) {

		'use strict';

		// If the string is equal to the word, perfect match.
		if (input === word) { return 1; }

		//if it's not a perfect match and is empty return 0
		if (word === "") { return 0; }

		var runningScore = 0,
		charScore,
		finalScore,
		string = input,
		lString = string.toLowerCase(),
		strLength = string.length,
		lWord = word.toLowerCase(),
		wordLength = word.length,
		idxOf,
		startAt = 0,
		fuzzies = 1,
		fuzzyFactor,
		i;

		// Cache fuzzyFactor for speed increase
		if (fuzziness) { fuzzyFactor = 1 - fuzziness; }

		// Walk through word and add up scores.
		// Code duplication occurs to prevent checking fuzziness inside for loop
		if (fuzziness) {
			for (i = 0; i < wordLength; i+=1) {

				// Find next first case-insensitive match of a character.
				idxOf = lString.indexOf(lWord[i], startAt);

				if (idxOf === -1) {

					fuzzies += fuzzyFactor;

				} else {

					if (startAt === idxOf) {

						// Consecutive letter & start-of-string Bonus
						charScore = 0.7;

					} else {

						charScore = 0.1;

						// Acronym Bonus
						// Weighing Logic: Typing the first character of an acronym is as if you
						// preceded it with two perfect character matches.
						if (string[idxOf - 1] === ' ') { charScore += 0.8; }
					}

					// Same case bonus.
					if (string[idxOf] === word[i]) { charScore += 0.1; }

					// Update scores and startAt position for next round of indexOf
					runningScore += charScore;
					startAt = idxOf + 1;
				}
			}

		} else {

			for (i = 0; i < wordLength; i+=1) {

				idxOf = lString.indexOf(lWord[i], startAt);

				if (-1 === idxOf) { return 0; }

				if (startAt === idxOf) {
					charScore = 0.7;
				} else {
					charScore = 0.1;
					if (string[idxOf - 1] === ' ') { charScore += 0.8; }
				}

				if (string[idxOf] === word[i]) { charScore += 0.1; }

				runningScore += charScore;
				startAt = idxOf + 1;
			}
		}

		// Reduce penalty for longer strings.
		finalScore = 0.5 * (runningScore / strLength    + runningScore / wordLength) / fuzzies;

		if ((lWord[0] === lString[0]) && (finalScore < 0.85)) {
			finalScore += 0.15;
		}

		return finalScore;
	};

	// Get nice file size
	$.WS_Form.prototype.get_file_size = function(bytes) {

		if(bytes >= 1048576) {

			bytes = Math.round(bytes / 1048576, 2) + ' MB';

		} else if(bytes >= 1024) {

			bytes = Math.round(bytes / 1024, 2) + ' KB';

		} else if(bytes > 1) {

			bytes = bytes + ' bytes';

		} else if(bytes == 1) {

			bytes = bytes + ' byte';

		} else {

			bytes = '0 bytes';
		}

		return bytes;
	}

	// Get URL from string
	$.WS_Form.prototype.get_url = function(url_input) {

		var url_pattern = /^(https?:\/\/)?((([a-z\d]([a-z\d-]*[a-z\d])*)\.)+[a-z]{2,}|((\d{1,3}\.){3}\d{1,3})|localhost)(:\d{1,5})?(\/[-a-z\d%_.~+]*)*(\?[;&a-z\d%_.~+=-]*)?(#[a-z\d_-]*)?$/i;
		return url_pattern.test(url_input) ? url_input : '';
	}

	// Get tel from string
	$.WS_Form.prototype.get_tel = function(tel_input) {
	
		return tel_input.replace(/[^+\d]+/g, "");
	}

	// Get email from string
	$.WS_Form.prototype.get_email = function(email_input) {

		var email_pattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
		return email_pattern.test(email_input) ? email_input : '';
	}

	// Insert text into an input
	$.WS_Form.prototype.input_insert_text = function(input, text) {

		// Get meta_key
		var meta_key = input.attr('data-meta-key-type');

		var is_regular_input = false;

		switch(meta_key) {

			case 'text_editor' :

				// Insert text into Visual tab
				tinymce.activeEditor.execCommand('mceInsertContent', false, text);

				// Insert text into text tab
				is_regular_input = true;

				break;

			case 'html_editor' :

				// Insert text
				var code_editor = $('.CodeMirror')[0].CodeMirror;
				var code_editor_doc = code_editor.getDoc();
				var code_editor_cursor = code_editor_doc.getCursor();
				code_editor_doc.replaceRange(text, code_editor_cursor);

				// Save
				var code_editor_value = code_editor.getValue();
				var code_editor_textarea = code_editor.getTextArea();
				$(code_editor_textarea).val(code_editor_value).trigger('keyup');

				break;
		
			default :

				is_regular_input = true;
		}

		if(is_regular_input) {

			// Remember scroll top positions
			var obj_sidebar_inner = input.closest('.wsf-sidebar-inner');
			var scroll_top_sidebar_inner = obj_sidebar_inner.scrollTop();
			var scroll_top_input = input.scrollTop();

			// Insert at caret position
			var caret_position_start = input[0].selectionStart;
			var caret_position_end = input[0].selectionEnd;
			var input_val = input.val();
			input.val(input_val.substring(0, caret_position_start) + text + input_val.substring(caret_position_end));
			input.trigger('focus').trigger('change');

			// Set new caret position
			var new_caret_position = caret_position_start + text.length;
			if(input.prop('selectionStart') !== null) { input.prop('selectionStart', new_caret_position); }
			if(input.prop('selectionEnd') !== null) { input.prop('selectionEnd', new_caret_position); }

			// Recall scroll top positions
			obj_sidebar_inner.scrollTop(scroll_top_sidebar_inner);
			input.scrollTop(scroll_top_input);
		}
	}

	// Insert function into an input
	$.WS_Form.prototype.input_insert_function = function(input, function_name, check_existing, highlight_parameters) {

		if(typeof check_existing === 'undefined') { check_existing = false; }

		// Get existing value
		var input_value = input.val();
		var input_value_blank = (input_value == '');

		// Get meta_key
		var meta_key = input.attr('data-meta-key-type');

		// If input already contains this function, move to end of function and return
		if(check_existing && !input_value_blank) {

			var input_value_index = input_value.indexOf(function_name.slice(0, -1));
			if(input_value_index !== -1) {

				var bracket_start_index = input_value_index + function_name.length - 2;
				var input_string = input_value.substring(bracket_start_index);
				var bracket_finish_index = this.get_bracket_finish_index(input_string);

				if(bracket_finish_index !== -1) {

					var new_caret_position = bracket_start_index + bracket_finish_index;

					switch(meta_key) {

						case 'text_editor' :
						case 'html_editor' :

							// Skip
							break;

						default :

							// Set new caret position
							input.focus();
							if(input.prop('selectionStart') !== null) { input.prop('selectionStart', new_caret_position); }
							if(input.prop('selectionEnd') !== null) { input.prop('selectionEnd', new_caret_position); }
					}
				}
			}

			return;
		}

		// Calculate parameter length
		var bracket_start_index = function_name.indexOf('(');
		if(bracket_start_index === -1) {

			parameter_length = 0;
			highlight_parameters = false;

		} else {

			var input_string = function_name.substring(bracket_start_index);
			var bracket_finish_index = bracket_start_index + this.get_bracket_finish_index(input_string);
			var parameter_length = bracket_finish_index - bracket_start_index - 1;
		}

		switch(meta_key) {

			case 'text_editor' :

				// Insert
				tinymce.activeEditor.execCommand('mceInsertContent', false, function_name);

				// Set new caret position
				if(input_value_blank) {
					var node = tinymce.activeEditor.selection.getNode();
					tinymce.activeEditor.selection.setCursorLocation(node.firstChild, function_name.length - 1);
				}

				break;

			case 'html_editor' :

				// Insert
				var code_editor = $('.CodeMirror')[0].CodeMirror;
				var code_editor_doc = code_editor.getDoc();
				var code_editor_cursor = code_editor_doc.getCursor();
				code_editor_doc.replaceRange(function_name, code_editor_cursor);

				// Save
				var code_editor_value = code_editor.getValue();
				var code_editor_textarea = code_editor.getTextArea();
				$(code_editor_textarea).val(code_editor_value).trigger('keyup');

				// Set new caret position
				var code_editor_cursor = code_editor_doc.getCursor();
				code_editor_cursor.ch--;
				code_editor.focus();
				code_editor_doc.setCursor(code_editor_cursor);

				break;

			default :

				// Insert
				var caret_position_start = input[0].selectionStart;
				var caret_position_end = input[0].selectionEnd;
				var input_val = input.val();
				input.val(input_val.substring(0, caret_position_start) + function_name + input_val.substring(caret_position_end));
				input.trigger('focus').trigger('change');

				// Set new caret position
				var new_caret_position = caret_position_start + function_name.length - (highlight_parameters ? 1 : 0);
				if(input.prop('selectionStart') !== null) { input.prop('selectionStart', new_caret_position - (highlight_parameters ? parameter_length : 0)); }
				if(input.prop('selectionEnd') !== null) { input.prop('selectionEnd', new_caret_position); }
		}
	}

	// Delete character in an input
	$.WS_Form.prototype.input_delete = function(input) {

		// Get meta_key
		var meta_key = input.attr('data-meta-key-type');

		switch(meta_key) {

			case 'text_editor' :

				var editor_range = tinymce.activeEditor.selection.getRng();
				if(editor_range.endOffset == 0) { break; }
				var node = editor_range.commonAncestorContainer;
				var range = document.createRange();
				range.selectNodeContents(node);
				range.setStart(node, editor_range.endOffset - 1);
				range.setEnd(node, editor_range.endOffset);
				range.deleteContents();
				tinymce.activeEditor.focus();

				break;

			case 'html_editor' :

				var code_editor = $('.CodeMirror')[0].CodeMirror;
				var code_editor_doc = code_editor.getDoc();
				var code_editor_cursor_start = $.extend(true, {}, code_editor_doc.getCursor());
				var code_editor_cursor_end = $.extend(true, {}, code_editor_doc.getCursor());
				code_editor_cursor_start.ch = code_editor_cursor_start.ch -1;
				code_editor_cursor_end.ch = code_editor_cursor_end.ch;
				code_editor_doc.replaceRange('', code_editor_cursor_start, code_editor_cursor_end);
				code_editor.focus();
				code_editor_doc.setCursor(code_editor_cursor_start);

				break;

			default :

				var caret_position = input[0].selectionStart;
				var input_val = input.val();
				input.val(input_val.substring(0, caret_position - 1) + input_val.substring(caret_position - 0));
				input.focus();
				var new_caret_position = caret_position - 1;
				if(input.prop('selectionStart') !== null) { input.prop('selectionStart', new_caret_position); }
				if(input.prop('selectionEnd') !== null) { input.prop('selectionEnd', new_caret_position); }
		}
	}

	// Clear an input
	$.WS_Form.prototype.input_clear = function(input) {

		// Get meta_key
		var meta_key = input.attr('data-meta-key-type');

		switch(meta_key) {

			case 'text_editor' :

				tinymce.activeEditor.setContent('');
				tinymce.activeEditor.focus();

				break;

			case 'html_editor' :

				var code_editor = $('.CodeMirror')[0].CodeMirror;
				code_editor.setValue("");
				code_editor.focus();

				var code_editor_value = code_editor.getValue();
				var code_editor_textarea = code_editor.getTextArea();
				$(code_editor_textarea).val('').trigger('keyup');

				break;

			default :

				input.val('');
				input.focus();
		}
	}

	// Get website URL
	$.WS_Form.prototype.get_plugin_website_url = function(path, medium) {

		if(typeof path === 'undefined') { path = ''; }
		var medium_parameter = (typeof medium == 'undefined') ? '' : '&utm_medium=' + medium;

		// Keep hash fragments after UTM query parameters
		var hash = '';
		var hash_index = path.indexOf('#');
		if(hash_index > -1) {

			hash = path.substr(hash_index);
			path = path.substr(0, hash_index);
		}
		return 'https://wsform.com' + path + '?utm_source=ws_form' + medium_parameter + hash;
	}

	// mod_security fix
	$.WS_Form.prototype.mod_security_fix = function(input_string) {

		var output_string = this.replace_all(input_string, '#', '~WSF%23~');
		output_string = this.replace_all(output_string, '<', '~WSF%60~');
		output_string = this.replace_all(output_string, '>', '~WSF%62~');
		output_string = this.replace_all(output_string, 'SELECT', '~WSFTCELES~');
		output_string = this.replace_all(output_string, 'select', '~WSFtceles~');
		output_string = this.replace_all(output_string, 'Select', '~WSFtceleS~');
		output_string = this.replace_all(output_string, 'style', '~WSFelyts~');
		output_string = this.replace_all(output_string, 'STYLE', '~WSFELYTS~');
		output_string = this.replace_all(output_string, 'src', '~WSFcrs~');
		output_string = this.replace_all(output_string, 'SRC', '~WSFCRS~');
		output_string = this.replace_all(output_string, 'xmlns', '~WSFsnlmx~');
		output_string = this.replace_all(output_string, 'XMLNS', '~WSFSNLMX~');
		output_string = this.replace_all(output_string, 'object_id', '~WSFid_tcejbo~');

		return output_string;
	}

	// Is dragged object a file?
	$.WS_Form.prototype.drag_is_file = function(e) {

		// Form list drag. Skip the import overlay.
		if($.WS_Form.form_folder_drag) { return false; }

		if(
			(typeof e.originalEvent !== 'undefined') &&
			(typeof e.originalEvent.dataTransfer !== 'undefined') &&
			(typeof e.originalEvent.dataTransfer.types !== 'undefined')
		) {

			var data_transfer_types = e.originalEvent.dataTransfer.types;

			if(
				(typeof data_transfer_types.includes === 'function') &&
				data_transfer_types.includes('application/x-wsf-form-ids')
			) { return false; }

			return data_transfer_types.includes('Files');
		}

		return true;
	}

	// Sidebar import drop zone — under sub-nav (.wsf-sidebar-tabs) down to sidebar footer
	$.WS_Form.prototype.sidebar_upload_dropzone_position = function(upload_window_obj) {

		if(!upload_window_obj || !upload_window_obj.length) { return; }

		var sidebar_obj = upload_window_obj.data('wsf-sidebar');
		if(!sidebar_obj || !sidebar_obj.length) {

			sidebar_obj = upload_window_obj.closest('.wsf-sidebar');
			upload_window_obj.data('wsf-sidebar', sidebar_obj);
		}

		if(!sidebar_obj.length) { return; }

		var sidebar_el = sidebar_obj[0];
		var tabs_el = $('.wsf-sidebar-tabs', sidebar_obj).get(0);
		var footer_obj = $('.wsf-sidebar-footer', sidebar_obj).first();

		var sidebar_rect = sidebar_el.getBoundingClientRect();
		var top = tabs_el ? tabs_el.getBoundingClientRect().bottom : sidebar_rect.top;
		var bottom = sidebar_rect.bottom;

		if(
			footer_obj.length &&
			footer_obj.is(':visible') &&
			(window.getComputedStyle(footer_obj[0]).display !== 'none')
		) {

			bottom = footer_obj[0].getBoundingClientRect().top;
		}

		upload_window_obj.css({
			position: 'fixed',
			top: Math.max(0, top) + 'px',
			left: sidebar_rect.left + 'px',
			width: Math.max(0, sidebar_rect.width) + 'px',
			height: Math.max(0, bottom - top) + 'px',
			right: 'auto',
			bottom: 'auto',
			margin: 0,
			zIndex: 100001
		});
	}

	// Show sidebar import drop zone (position + reveal)
	$.WS_Form.prototype.sidebar_upload_dropzone_show = function(upload_window_obj) {

		if(!upload_window_obj || !upload_window_obj.length) { return; }

		var ws_this = this;
		var sidebar_obj = upload_window_obj.data('wsf-sidebar');
		if(!sidebar_obj || !sidebar_obj.length) {

			sidebar_obj = upload_window_obj.closest('.wsf-sidebar');
			upload_window_obj.data('wsf-sidebar', sidebar_obj);
		}

		this.sidebar_upload_dropzone_position(upload_window_obj);
		upload_window_obj.show();

		// Keep aligned while the sidebar scrolls / resizes
		if(typeof upload_window_obj.data('wsf-sidebar-dropzone-bound') === 'undefined') {

			var position = function() {

				if(!upload_window_obj.is(':visible')) { return; }

				ws_this.sidebar_upload_dropzone_position(upload_window_obj);
			};

			$(window).on('resize.wsf_sidebar_upload_dropzone', position);

			var sidebar_inner_obj = $('.wsf-sidebar-inner', sidebar_obj);
			if(sidebar_inner_obj.length) {

				sidebar_inner_obj.on('scroll.wsf_sidebar_upload_dropzone', position);
			}

			if(
				(typeof MutationObserver !== 'undefined') &&
				sidebar_obj.length
			) {

				var observer = new MutationObserver(position);
				observer.observe(sidebar_obj[0], { attributes: true, attributeFilter: ['class', 'style'] });
			}

			upload_window_obj.data('wsf-sidebar-dropzone-bound', true);
		}
	}

	// Tooltip
	$.WS_Form.prototype.esc_attr_tooltip = function(title, position) {

		if(typeof position === 'undefined') { position = 'bottom-center'; }

		if($.WS_Form.settings_plugin.helper_icon_tooltip) {

			return ' data-wsf-tooltip="' + this.esc_attr(position) + '" title="' + this.esc_attr(title) + '"';

		} else {

			return ' title="' + this.esc_attr(title) + '"';
		}
	}

	// Tooltips
	$.WS_Form.prototype.tooltips = function() {

		$('#wpbody').on('mouseenter', '[data-wsf-tooltip]', function() {

			$(this).attr('data-wsf-tooltip-title', $(this).attr('title')).removeAttr('title');
		});
		$('#wpbody').on('mouseleave', '[data-wsf-tooltip-title]', function() {

			$(this).attr('title', $(this).attr('data-wsf-tooltip-title')).removeAttr('data-wsf-tooltip-title');
		});
	}

	// Variable helper modal
	$.WS_Form.prototype.variable_helper_modal = function() {

		// Initialize floating modal (moves to #wpbody for dragging)
		this.variable_helper_modal_instance = new WS_Form_Modal({

			id: 'wsf-variable-helper-modal',
			backdrop: false,
			dialog: false,
			draggable: true,
			close_on_escape: false,
			append_to_body: true
		});

		var variables_helper_modal_obj = this.variable_helper_modal_instance.modal_obj;

		// Build tabs HTML
		var tabs_html = '';
		var tab_content_html = '';
		var group_id_old = false;

		// Fields
		tabs_html += '<li data-wsf-vh-group-id="hash-field" class="wsf-vh-tab wsf-vh-tab-active">#field</li>';	
		tab_content_html += '<div id="wsf-vh-group-hash-field" class="wsf-vh-group wsf-vh-group-active"></div>';

		// Variables
		for(var parse_variable_help_index in $.WS_Form.parse_variable_help) {

			if(!$.WS_Form.parse_variable_help.hasOwnProperty(parse_variable_help_index)) { continue; }

			var variable = $.WS_Form.parse_variable_help[parse_variable_help_index];

			// Tab
			if(variable.group_id != group_id_old) {

				// Add variable group to tabs
				tabs_html += '<li data-wsf-vh-group-id="' + variable.group_id + '" class="wsf-vh-tab">' + this.esc_html(variable.group_label) + '</li>';				

				// Close tab content
				if(group_id_old !== false) {

					tab_content_html += '</div></div>';
				}

				// Remember old group ID
				group_id_old = variable.group_id;

				// Build content
				tab_content_html += '<div id="wsf-vh-group-' + this.esc_attr(variable.group_id) + '" class="wsf-vh-group">';
				tab_content_html += '<h3>' + this.esc_html(variable.group_label) + '</h3><div class="wsf-vh-group-inner">';
			}

			// Tab content
			tab_content_html += this.variable_helper_modal_var_html(variable);

		}

		// Close tab content
		tab_content_html += '</div></div>';

		// Inject into modal
		$('#wsf-variable-helper-variables').append('<ul id="wsf-variable-helper-tabs">' + tabs_html + '</ul><div id="wsf-variable-helper-tab-content">' + tab_content_html + '</div>');

		// Tabs functionality
		$('.wsf-vh-tab', variables_helper_modal_obj).on('click', function(e) {

			e.preventDefault();

			$.WS_Form.this.variable_helper_modal_tab_show($(this).attr('data-wsf-vh-group-id'));
		});

		$(window).on('resize', function() {

			$.WS_Form.this.variable_helper_modal_size();
		});

		// Change meta key if a different sidebar input focussed
		$('#wsf-sidebars').on('focus', 'input[type="text"],textarea', function() {

			$.WS_Form.this.variable_helper_modal_insert_obj = $(this);
		});
	}

	// Variable helper modal - Open
	$.WS_Form.prototype.variable_helper_modal_open = function(insert_obj, group_id) {

		// Remember meta key
		this.variable_helper_modal_insert_obj = insert_obj ? insert_obj : false;

		// Update field group tab content
		this.variable_helper_modal_field_group();

		// Show and center modal
		if(this.variable_helper_modal_instance) {

			this.variable_helper_modal_instance.open();
		}

		// Resize
		this.variable_helper_modal_size();

		// Search
		this.variable_helper_modal_search();

		// Insert into meta key
		this.variable_helper_modal_insert();

		// Copy
		this.variable_helper_modal_copy();

		// Focus on the search field
		$('#wsf-variable-helper-search-input').trigger('focus');

		if(group_id) {

			this.variable_helper_modal_tab_show(group_id);
		}
	}

	// Variable helper modal - Close
	$.WS_Form.prototype.variable_helper_modal_close = function() {

		if(this.variable_helper_modal_instance) {

			this.variable_helper_modal_instance.close();
		}
	}

	// Variable helper modal - Insert
	$.WS_Form.prototype.variable_helper_modal_insert = function() {

		// Get modal object
		var variables_helper_modal_obj = $('#wsf-variable-helper-modal');

		// Code click event
		$('.wsf-vh-var-code code', variables_helper_modal_obj).off().on('click', function(e) {

			e.preventDefault();

			if($.WS_Form.this.variable_helper_modal_insert_obj) {

				$.WS_Form.this.input_insert_text($.WS_Form.this.variable_helper_modal_insert_obj, $(this).html());
			}
		});
	}

	// Variable helper modal - Copy
	$.WS_Form.prototype.variable_helper_modal_copy = function() {

		// Get modal object
		var variables_helper_modal_obj = $('#wsf-variable-helper-modal');

		// Code copy event
		$('.wsf-vh-var-copy', variables_helper_modal_obj).off().on('click', function(e) {

			e.preventDefault();

			// Get text to copy
			var copy_text = $('code', $(this).closest('.wsf-vh-var-code')).html();
			if(copy_text === undefined) { return; }

			// Copy text to clipboard
			var copy_to_obj = $('<input>');
			$('body').append(copy_to_obj);
			copy_to_obj.val(copy_text).trigger('select');
			document.execCommand('copy');
			copy_to_obj.remove();
		});
	}

	// Variable helper modal - Center
	$.WS_Form.prototype.variable_helper_modal_center = function() {

		if(this.variable_helper_modal_instance) {

			this.variable_helper_modal_instance.center();
		}
	}

	// Variable helper modal - Show tab
	$.WS_Form.prototype.variable_helper_modal_tab_show = function(group_id) {

		// Get modal object
		var variables_helper_modal_obj = $('#wsf-variable-helper-modal');

		// Remove existing active class
		$('.wsf-vh-tab-active', variables_helper_modal_obj).removeClass('wsf-vh-tab-active');

		// Add active class to current tab
		$('.wsf-vh-tab[data-wsf-vh-group-id="' + group_id + '"]').addClass('wsf-vh-tab-active');

		// Hide tab content
		$('.wsf-vh-group-active', variables_helper_modal_obj).removeClass('wsf-vh-group-active');

		// Show tab content
		$('#wsf-vh-group-' + group_id).addClass('wsf-vh-group-active');
	}

	// Variable helper modal - Size
	$.WS_Form.prototype.variable_helper_modal_size = function() {

		// Get modal object
		var variables_helper_modal_obj = $('#wsf-variable-helper-modal');

		// Calculate modal height
		var height_modal = variables_helper_modal_obj.outerHeight();

		// Calculate title height
		var height_title = $('.wsf-modal-title', variables_helper_modal_obj).outerHeight();

		// Calculate search height
		var height_search = $('#wsf-variable-helper-search').outerHeight();

		// Calculate tabs height
		var height_tabs = $('#wsf-variable-helper-tabs').outerHeight();

		// Calculate h3 height
		var height_h3 = $('h3', $('#wsf-variable-helper-tab-content')).outerHeight();

		// Calculate height for tab content
		var height_content = height_modal - (height_title + 10 + height_search + 10 + height_tabs + 10 + height_h3) - 16;

		// Set tab content height
		$('.wsf-vh-group-inner', $('#wsf-variable-helper-tab-content')).css('height', height_content + 'px');
	}

	// Variable helper modal - Search
	$.WS_Form.prototype.variable_helper_modal_search = function() {

		// Build search array
		var search_array = [];

		// Fields

		// Process tabs
		for(var group_index in $.WS_Form.this.form.groups) {

			if(!$.WS_Form.this.form.groups.hasOwnProperty(group_index)) { continue; }

			var group = $.WS_Form.this.form.groups[group_index];

			// Process sections
			for(var section_index in group.sections) {

				if(!group.sections.hasOwnProperty(section_index)) { continue; }

				var section = group.sections[section_index];

				// Process fields
				for(var field_index in section.fields) {

					if(!section.fields.hasOwnProperty(field_index)) { continue; }

					var field = section.fields[field_index];

					var field_type_config = $.WS_Form.field_type_cache[field.type];

					if((typeof field_type_config.value_out) ? field_type_config.value_out : false) {

						// Build keyword
						var keyword = '#field(' + field.id + ') #field(' + field.id + ', ' + field.label.toLowerCase();
						var key = 'field_' + field.id;

						search_array.push({keyword: keyword, key: key, group_id: 'hash-field'});
					}
				}
			}
		}

		// Variables
		for(var parse_variable_help_index in $.WS_Form.parse_variable_help) {

			if(!$.WS_Form.parse_variable_help.hasOwnProperty(parse_variable_help_index)) { continue; }

			var variable = $.WS_Form.parse_variable_help[parse_variable_help_index];
 
			// Add variable
			var keyword = variable.value.substring(1).toLowerCase();
			keyword += ' #' + keyword;

			// Add keywords
			if(typeof variable.keyword !== 'undefined') {

				keyword += ' ' + variable.keyword.toLowerCase();
			}

			// Add group label
			keyword += ' ' + variable.group_label.toLowerCase();;

			// Add to search array
			search_array.push({keyword: keyword, key: variable.key, group_id: variable.group_id});
		}

		// Search
		$('#wsf-variable-helper-search-input').off().on('change input', function() {

			var keywords = $(this).val();
			keywords = keywords.toLowerCase().trim();

			if(
				(keywords.length <= 2) &&
				isNaN(keywords)
			) {

				// Show all tabs
				$('#wsf-variable-helper-tabs li.wsf-vh-tab').show();

				// Show all variables
				$('#wsf-variable-helper-tab-content .wsf-vh-var').show().removeAttr('data-hidden');

				// Hide no results
				$('#wsf-variable-helper-tab-content').show();
				$('#wsf-variable-helper-search-no-results').hide();

				// Resize
				$.WS_Form.this.variable_helper_modal_size();

				return;
			}

			var keyword_array = keywords.split(' ');

			var variables_matched = [];
			var variables_matched_count = 0;

			var group_ids_matched = [];

			for(var keyword_array_index in keyword_array) {

				if(!keyword_array.hasOwnProperty(keyword_array_index)) { continue; }

				var keyword = keyword_array[keyword_array_index];
				keyword = keyword.trim();

				search_array.find(function(search_array_config) {

					var score = 0;

					var search_array_keyword = search_array_config.keyword;

					var search_array_keyword_indexof = search_array_keyword.indexOf(keyword);

					if(search_array_keyword_indexof === 0) { score += 2; }
					if(search_array_keyword_indexof > 0) { score += 1; }

					if(score > 0) {

						if(typeof variables_matched[search_array_config.key] === 'undefined') {

							variables_matched[search_array_config.key] = score;

						} else {

							variables_matched[search_array_config.key] += score;
						}

						var group_id = search_array_config.group_id;

						if(group_ids_matched.indexOf(group_id) === -1) {

							group_ids_matched.push(group_id);
						}

						variables_matched_count++;
					}
				});
			}

			// Show results
			$('#wsf-variable-helper-tabs li.wsf-vh-tab').hide();
			$('#wsf-variable-helper-tab-content').show();
			$('#wsf-variable-helper-tab-content .wsf-vh-var').hide();
			$('#wsf-variable-helper-search-no-results').hide();

			if(variables_matched_count) {

				// Show matching tabs
				for(var group_ids_matched_index in group_ids_matched) {

					if(!group_ids_matched.hasOwnProperty(group_ids_matched_index)) { continue; }

					var group_id = group_ids_matched[group_ids_matched_index];

					$('#wsf-variable-helper-tabs li.wsf-vh-tab[data-wsf-vh-group-id="' + group_id + '"]').show();
				}

				// Show matching variables
				for(var key in variables_matched) {

					if(!variables_matched.hasOwnProperty(key)) { continue; }

					$('#wsf-variable-helper-tab-content .wsf-vh-var[data-wsf-vh-key="' + $.WS_Form.this.esc_selector(key) + '"]').show();
				}

				// Get first tab
				var tab_first_obj = $('#wsf-variable-helper-tabs li.wsf-vh-tab:visible').first();

				// Get group ID
				var group_id = tab_first_obj.attr('data-wsf-vh-group-id');

				// Show tab
				$.WS_Form.this.variable_helper_modal_tab_show(group_id);

			} else {

				// Show no results
				$('#wsf-variable-helper-tab-content').hide();
				$('#wsf-variable-helper-search-no-results').show();
			}

			// Resize
			$.WS_Form.this.variable_helper_modal_size();
		});
	}

	// Variable helper modal - Variables (#field)
	$.WS_Form.prototype.variable_helper_modal_field_group = function() {

		// Get modal object
		var variables_helper_modal_obj = $('#wsf-variable-helper-modal');

		// Get number of form tabs
		var group_count = $.WS_Form.this.form.groups.length;

		// Build tab content HTML
		var language_id = this.language('id');
		var language_label = this.language('field');

		var html_form = '';

		// Process tabs
		for(var group_index in $.WS_Form.this.form.groups) {

			if(!$.WS_Form.this.form.groups.hasOwnProperty(group_index)) { continue; }

			var group = $.WS_Form.this.form.groups[group_index];

			// Ship empty tabs
			if(group.sections.length === 0) { continue; }

			var html_group = '';

			// Process sections
			for(var section_index in group.sections) {

				if(!group.sections.hasOwnProperty(section_index)) { continue; }

				var section = group.sections[section_index];

				// Ship empty sections
				if(section.fields.length === 0) { continue; }

				var html_section = '';

				// Process fields
				for(var field_index in section.fields) {

					if(!section.fields.hasOwnProperty(field_index)) { continue; }

					var field = section.fields[field_index];

					var field_type_config = $.WS_Form.field_type_cache[field.type];

					if((typeof field_type_config.value_out) ? field_type_config.value_out : false) {

						html_section += this.variable_helper_modal_var_html({

							key: 'field_' + field.id,
							group_id: 'field',
							group_label: language_label,
							preamble: this.language('field') + ': <strong>' + this.esc_html(field.label) + '</strong>',
							value: '#field(' + field.id + ')',
							usage: ['client', 'action']
						});
					}
				}

				if(html_section) {

					html_group += '<div class="wsf-vh-var-section"><h5>' + this.language('section') + ': <strong>' + this.esc_html(section.label) + '</strong> (' + section.id + ')</h5>' + html_section + '</div>';
				}
			}

			if(html_group) {

				if(group_count > 0) {

					html_form += '<div class="wsf-vh-var-group"><h4>' + this.language('group') + ': <strong>' + this.esc_html(group.label) + '</strong> (' + group.id + ')</h4>';
				}

				html_form += html_group;

				if(group_count > 0) {

					html_form += '</div>';
				}
			}
		}

		if(html_form) {

			html_form = '<h3>#field</h3><div class="wsf-vh-group-inner">' + html_form + '</div>';

		} else {

			html_form = 'Empty form';
		}

		// Set HTML
		$('#wsf-vh-group-hash-field').html(html_form);
	}

	// Variable helper modal - Variable HTML
	$.WS_Form.prototype.variable_helper_modal_var_html = function(variable) {

		var tab_content_html = '<div class="wsf-vh-var" data-wsf-vh-key="' + this.esc_attr(variable.key) + '" data-wsf-vh-group-id="' + this.esc_attr(variable.group_id) + '">';

		// Help - Knowledge base article
		if(variable.kb_slug) {

			// Get knowledge base URL
			var kb_url = this.get_plugin_website_url('/knowledgebase/' + variable.kb_slug + '/', 'variable_helper');

			// Add icon
			tab_content_html += '<a class="wsf-vh-var-kb-url" href="' + this.esc_url(kb_url) + '" target="_blank"' + this.esc_attr_tooltip(this.language('field_kb_url'), 'left') + ' tabindex="-1">' + this.svg('question-circle') + '</a>';
		}

		// Help - Knowledge base category
		if(variable.kb_category_slug) {

			// Get knowledge base category URL
			var kb_category_url = this.get_plugin_website_url('/knowledgebase_category/' + variable.kb_category_slug + '/', 'variable_helper');

			// Add icon
			tab_content_html += '<a class="wsf-vh-var-kb-url" href="' + this.esc_url(kb_category_url) + '" target="_blank"' + this.esc_attr_tooltip(this.language('field_kb_url'), 'left') + ' tabindex="-1">' + this.svg('question-circle') + '</a>';
		}

		// Usage
		if(!variable.usage) { variable.usage = ['action']; }	// Fallback for actions

		tab_content_html += '<ul class="wsf-vh-var-usage">';

		// Process sections
		for(var usage_index in variable.usage) {

			if(!variable.usage.hasOwnProperty(usage_index)) { continue; }

			var variable_usage = variable.usage[usage_index];

			tab_content_html += '<li class="wsf-vh-var-usage-' + this.esc_attr(variable_usage) + '">' + this.language('usage_' + variable_usage) + '</li>';
		}

		tab_content_html += '</ul>';

		// Preamble
		if(variable.preamble) {

			// May contain HTML
			tab_content_html += '<p class="wsf-vh-var-preamble">' + variable.preamble + '</p>';
		}

		// Variable syntax
		tab_content_html += '<div class="wsf-vh-var-code"><code' + this.esc_attr_tooltip(this.language('variable_insert'), 'right') + '>' + this.esc_html(variable.value) + '</code> <div class="wsf-vh-var-copy"' + this.esc_attr_tooltip(this.language('clipboard'), 'right') + '>' + this.svg('clone') + '</div></div>';

		// Description
		if(variable.description) {

			// May contain HTML
			tab_content_html += '<p class="wsf-vh-var-description">' + variable.description + '</p>';
		}

		tab_content_html += '</div>';

		return tab_content_html;
	}

	// Input auto size
	$.WS_Form.prototype.input_auto_size = function(input_obj, dummy_class, pad) {

		if(typeof pad === 'undefined') { pad = 0; }

		this.input_auto_size_process(input_obj, dummy_class, pad);

		input_obj.on('change input', function() {

			$.WS_Form.this.input_auto_size_process($(this), dummy_class, pad);
		})
	}

	$.WS_Form.prototype.input_auto_size_process = function(input_obj, dummy_class, pad) {

		if(typeof pad === 'undefined') { pad = 0; }

		var input_val = input_obj.val();

		var input_width_obj = $('<span' + ((typeof dummy_class !== 'undefined') ? ' class="' + this.esc_attr(dummy_class) + '"' : '') + '>' + this.esc_html(input_val) + '</span>');

		input_width_obj.hide().appendTo(document.body);

		var input_width = input_width_obj.width() + pad;

		input_width_obj.remove();

		input_obj.width(input_width);
	}

	// Get meta keys associated with a field type
	$.WS_Form.prototype.field_type_meta_keys = function(field_type, config_filter, config_filter_global) {

		if(typeof config_filter === 'undefined') { config_filter = false; }
		if(typeof config_filter_global === 'undefined') { config_filter_global = false; }

		var field_type_meta = [];

		// Get fieldsets
		var fieldsets = field_type.fieldsets;

		for(var key in fieldsets) {

			if(!fieldsets.hasOwnProperty(key)) { continue; }

			var fieldset = fieldsets[key];

			// Render fieldset variables
			if(typeof fieldset.meta_keys !== 'undefined') {

				for(var key in fieldset.meta_keys) {

					if(!fieldset.meta_keys.hasOwnProperty(key)) { continue; }

					var meta_key = fieldset.meta_keys[key];

					if(config_filter) {

						// Get meta key config
						if(typeof $.WS_Form.meta_keys[meta_key] === 'undefined') { continue; }
						var meta_key_config = $.WS_Form.meta_keys[meta_key];

						var config_filter_true = (typeof meta_key_config[config_filter] !== 'undefined') ? meta_key_config[config_filter] : false;

						if(config_filter_true) {

							var required_setting = true;

							// Check to see if a global override setting exists
							var config_filter_global_value = (typeof meta_key_config[config_filter_global] !== 'undefined') ? meta_key_config[config_filter_global] : false;

							if(
								config_filter_global_value &&
								(typeof $.WS_Form.settings_plugin[config_filter_global_value] !== 'undefined') &&
								($.WS_Form.settings_plugin[config_filter_global_value] !== '') &&
								($.WS_Form.settings_plugin[config_filter_global_value] !== false)
							) {

								required_setting = false;
							}

							if(required_setting) {

								field_type_meta.push(meta_key);
							}
						}

					} else {

						field_type_meta.push(meta_key);
					}
				}
			}

			// Render child fieldset
			if(typeof fieldset.fieldsets !== 'undefined') {

				var field_type_meta_keys_return = this.field_type_meta_keys(fieldset, config_filter, config_filter_global);
				if(field_type_meta_keys_return.length > 0) { field_type_meta = field_type_meta.concat(field_type_meta_keys_return); }
			}
		}

		return field_type_meta;
	}

	$.WS_Form.prototype.set_preview_url_styler = function() {

		// Get style ID
		var style_id = this.get_object_meta_value(this.form, 'style_id', 0);

		if(style_id == 0) {

			style_id = ws_form_settings.style_id_default;
		}

		$('[data-action="wsf-style"]').attr('href', this.get_preview_url(this.form.id, false, style_id, false, false));
	}


	$.WS_Form.prototype.get_preview_url = function(form_id, template_id, style_id, conversational, submit_hash) {

		if(typeof form_id === 'undefined') { form_id = 0; }
		if(typeof template_id === 'undefined') { template_id = 'styler'; }
		if(typeof conversational === 'undefined') { conversational = false; }
		if(typeof submit_hash === 'undefined') { submit_hash = false; }

		// Form ID
		var query_args = [];
		query_args.push('wsf_preview' + (conversational ? '_conversational' : '') + '_form_id=' + parseInt(form_id, 10));

		// Template ID
		if(template_id) {

			query_args.push('wsf_preview_template_id=' + template_id);
		}

		// Style ID
		query_args.push('wsf_preview_styler=true');

		// Submit hash
		if(submit_hash) {

			query_args.push('wsf_submit_hash=' + submit_hash);
		}

		// Random 
		var characters = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
		var rand_string = '';
		for(var i = 0; i < 12; ++i) { rand_string += characters.charAt(Math.floor(Math.random() * characters.length)); }


		query_args.push('wsf_rand=' + rand_string);

		return ws_form_settings.url_home + '?' + query_args.join('&');
	}

	// Sidebar - Support - Open
	window.sidebar_support_open = function(ws_this, obj_form, obj_button) {

		var obj_outer = $('#wsf-sidebar-support');

		// Button - Cancel
		$('[data-action="wsf-sidebar-cancel"]', obj_outer).on('click', function() {

			ws_this.sidebar_reset();
		});

		// Set up key shortcuts
		$.WS_Form.this.keydown[27] = {'function': function() { ws_this.sidebar_reset(); }, 'ctrl_key': false};

		// Initialize
		var inits = ['knowledgebase'];
		ws_this.sidebar_inits(inits, obj_outer);

		// Open conditional sidebar
		ws_this.sidebar_open('support');
	}

	// Method - Group - Edit
	window.wsf_group_edit = function(ws_this, obj_group, obj_button) {

		ws_this.object_edit(obj_group);
	}

	// Method - Group - Clone
	window.wsf_group_clone = function(ws_this, obj_group, obj_button) {

		// Process form sidebar as a cancel event
		ws_this.object_cancel(obj_group);

		// Clone object
		ws_this.group_put_clone(obj_group);

		// Open toolbox sidebar
		ws_this.sidebar_reset();
	}

	// Method - Group - Delete
	window.wsf_group_delete = function(ws_this, obj_group, obj_button) {

		var buttons = [

			{label:ws_this.language('cancel'), action:'wsf-cancel'},
			{label:ws_this.language('delete'), action:'wsf-confirm', class:'wsf-button-danger'}
		];

		ws_this.popover(ws_this.language('confirm_group_delete'), buttons, obj_group, function() {

			// Process form sidebar as a cancel event
			ws_this.object_cancel(obj_group);

			ws_this.object_delete(obj_group);

			// Open toolbox sidebar
			ws_this.sidebar_reset();
		});
	}

	// Method - Group - Download
	window.wsf_group_download = function(ws_this, obj_group, obj_button) {

		ws_this.object_download(obj_group);
	}

	// Method - Group - Upload
	window.wsf_group_upload = function(ws_this, obj_group, obj_button) {

		ws_this.object_upload(obj_group);
	}

	// Method - Group - Add to Library
	window.wsf_group_template_add = function(ws_this, obj_group, obj_button) {

		ws_this.object_template_add(obj_group);
	}

	// Method - Section - Edit
	window.wsf_section_edit = function(ws_this, obj_section, obj_button) {

		ws_this.object_edit(obj_section);
	}

	// Method - Section - Clone
	window.wsf_section_clone = function(ws_this, obj_section, obj_button) {

		// Process form sidebar as a cancel event
		ws_this.object_cancel(obj_section);

		// Clone objecty
		ws_this.section_put_clone(obj_section);

		// Open toolbox sidebar
		ws_this.sidebar_reset();
	}

	// Method - Section - Delete
	window.wsf_section_delete = function(ws_this, obj_section, obj_button) {

		var buttons = [

			{label:ws_this.language('cancel'), action:'wsf-cancel'},
			{label:ws_this.language('delete'), action:'wsf-confirm', class:'wsf-button-danger'}
		];

		ws_this.popover(ws_this.language('confirm_section_delete'), buttons, obj_section, function() {

			// Process form sidebar as a cancel event
			ws_this.object_cancel(obj_section);

			ws_this.object_delete(obj_section);

			// Open toolbox sidebar
			ws_this.sidebar_reset();
		});
	}

	// Method - Section - Download
	window.wsf_section_download = function(ws_this, obj_section, obj_button) {

		ws_this.object_download(obj_section);
	}

	// Method - Section - Upload
	window.wsf_section_upload = function(ws_this, obj_section, obj_button) {

		ws_this.object_upload(obj_section);
	}

	// Method - Section - Add to Library
	window.wsf_section_template_add = function(ws_this, obj_section, obj_button) {

		ws_this.object_template_add(obj_section);
	}

	// Method - Field - Edit
	window.wsf_field_edit = function(ws_this, obj_field, obj_button) {

		ws_this.object_edit(obj_field);
	}

	// Method - Field - Clone
	window.wsf_field_clone = function(ws_this, obj_field, obj_button) {

		// Save changes on any open objects
		ws_this.object_save_changes();

		// Clone object
		ws_this.field_put_clone(obj_field);

		// Open toolbox sidebar
		ws_this.sidebar_reset();
	}

	// Method - Field - Delete
	window.wsf_field_delete = function(ws_this, obj_field, obj_button) {

		var buttons = [

			{label:ws_this.language('cancel'), action:'wsf-cancel'},
			{label:ws_this.language('delete'), action:'wsf-confirm', class:'wsf-button-danger'}
		];

		ws_this.popover(ws_this.language('confirm_field_delete'), buttons, obj_field, function() {

			// Process form sidebar as a cancel event
			ws_this.object_cancel(obj_field);

			// Delete object
			ws_this.object_delete(obj_field);

			// Open toolbox sidebar
			ws_this.sidebar_reset();
		});
	}

})(jQuery);
