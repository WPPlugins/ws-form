(function($) {

	'use strict';

	var open_stack = [];
	var escape_bound = false;

	function get_focusable_elements(container) {

		if(!container) { return []; }

		var nodes = container.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])');
		var result = [];

		for(var i = 0; i < nodes.length; i++) {

			var node = nodes[i];

			if(node.closest('[hidden]') || (node.getAttribute('aria-hidden') === 'true')) { continue; }

			if((node.offsetWidth <= 0) && (node.offsetHeight <= 0) && (node.getClientRects().length === 0)) { continue; }

			result.push(node);
		}

		return result;
	}

	function bind_escape_once() {

		if(escape_bound) { return; }
		escape_bound = true;

		$(document).on('keydown.wsf_modal', function(e) {

			var top_modal = null;

			for(var i = open_stack.length - 1; i >= 0; i--) {

				var candidate = open_stack[i];

				if(!candidate || !candidate.is_open()) {

					open_stack.splice(i, 1);
					continue;
				}

				top_modal = candidate;
				break;
			}

			if(!top_modal) { return; }

			if((e.key === 'Escape') || (e.keyCode === 27)) {

				if(top_modal.close_on_escape) {

					e.preventDefault();
					top_modal.close('escape');
				}

				return;
			}

			if(((e.key === 'Tab') || (e.keyCode === 9)) && top_modal.dialog && top_modal.modal_obj && top_modal.modal_obj.length) {

				var container = top_modal.modal_obj[0];
				var focusable = get_focusable_elements(container);

				if(focusable.length === 0) {

					e.preventDefault();
					container.focus();
					return;
				}

				var first = focusable[0];
				var last = focusable[focusable.length - 1];
				var active = document.activeElement;
				var inside = container.contains(active);

				if(e.shiftKey) {

					if(!inside || (active === first) || (active === container)) {

						e.preventDefault();
						last.focus();
					}

				} else if(!inside || (active === last)) {

					e.preventDefault();
					first.focus();
				}
			}
		});
	}

	function stack_push(modal) {

		stack_remove(modal);
		open_stack.push(modal);
	}

	function stack_remove(modal) {

		for(var i = open_stack.length - 1; i >= 0; i--) {

			if(open_stack[i] === modal) {

				open_stack.splice(i, 1);
			}
		}
	}

	function esc_attr(value) {

		return String(value == null ? '' : value)
			.replace(/&/g, '&amp;')
			.replace(/"/g, '&quot;')
			.replace(/'/g, '&#039;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;');
	}

	function get_settings() {

		return (typeof window.ws_form_modal_settings === 'object' && window.ws_form_modal_settings) ? window.ws_form_modal_settings : {};
	}

	function WS_Form_Modal(options) {

		if(!(this instanceof WS_Form_Modal)) {

			return new WS_Form_Modal(options);
		}

		if(typeof options !== 'object' || !options) { options = {}; }

		this.id = options.id ? String(options.id) : '';
		if(!this.id) { return; }

		this.ns = '.wsf_modal_' + this.id.replace(/[^a-zA-Z0-9_]/g, '_');
		this.on_open = (typeof options.on_open === 'function') ? options.on_open : false;
		this.on_close = (typeof options.on_close === 'function') ? options.on_close : false;
		this.on_action = (typeof options.on_action === 'function') ? options.on_action : false;

		this.modal_obj = $(document.getElementById(this.id));

		var created_dynamically = false;

		if(!this.modal_obj.length) {

			this.build_dom(options);
			created_dynamically = true;
		}

		this.backdrop_obj = $(document.getElementById(this.id + '-backdrop'));
		this.backdrop = (typeof options.backdrop === 'boolean') ? options.backdrop : (this.backdrop_obj.length > 0);
		this.dialog = (typeof options.dialog === 'boolean') ? options.dialog : this.modal_obj.hasClass('wsf-modal-dialog');
		this.draggable = (typeof options.draggable === 'boolean') ? options.draggable : (this.modal_obj.hasClass('wsf-modal-draggable') || (this.modal_obj.attr('data-wsf-modal-draggable') === '1'));
		this.close_on_backdrop = (typeof options.close_on_backdrop === 'boolean') ? options.close_on_backdrop : this.backdrop;
		this.close_on_escape = (typeof options.close_on_escape === 'boolean') ? options.close_on_escape : this.dialog;

		if(!created_dynamically && options.append_to_body && this.modal_obj.length) {

			var append_target = $('#wpbody').length ? $('#wpbody') : $('body');

			if(this.backdrop_obj.length) {

				append_target.append(this.backdrop_obj.detach());
			}

			append_target.append(this.modal_obj.detach());
		}

		this.bind();
	}

	// Build modal DOM when not rendered by PHP
	WS_Form_Modal.prototype.build_dom = function(options) {

		var settings = get_settings();
		var has_backdrop = (typeof options.backdrop === 'boolean') ? options.backdrop : true;
		var is_dialog = (typeof options.dialog === 'boolean') ? options.dialog : true;
		var is_draggable = !!options.draggable;
		var show_icon = (options.icon !== false);
		var show_close = (options.close_button !== false);
		var close_action = options.close_action ? String(options.close_action) : 'wsf-close';
		var close_label = options.close_label ? String(options.close_label) : (settings.label_close || 'Close');
		var icon_svg = show_icon ? (settings.icon_svg || '') : '';
		var close_svg = settings.close_icon_svg || '';

		var classes = ['wsf-modal'];
		if(is_dialog) { classes.push('wsf-modal-dialog'); }
		if(is_draggable) { classes.push('wsf-modal-draggable'); }

		var html = '';

		var title_id = this.id + '-title';
		var dialog_attrs = is_dialog ? (' role="dialog" aria-modal="true" aria-labelledby="' + esc_attr(title_id) + '" tabindex="-1"') : '';

		if(has_backdrop) {

			html += '<div id="' + esc_attr(this.id + '-backdrop') + '" class="wsf-modal-backdrop" style="display: none;"></div>';
		}

		html += '<div id="' + esc_attr(this.id) + '" class="' + esc_attr(classes.join(' ')) + '"' + dialog_attrs + (is_draggable ? ' data-wsf-modal-draggable="1"' : '') + ' style="display: none;">';
		html += '<div class="wsf-modal-title">' + icon_svg + '<h2 id="' + esc_attr(title_id) + '"></h2></div>';

		if(show_close) {

			html += '<button type="button" class="wsf-modal-close" data-action="' + esc_attr(close_action) + '" aria-label="' + esc_attr(close_label) + '" title="' + esc_attr(close_label) + '"><span aria-hidden="true">' + close_svg + '</span></button>';
		}

		html += '<div class="wsf-modal-content"></div>';

		if(options.buttons) {

			var cancel_cfg = options.buttons.cancel;
			var primary_cfg = options.buttons.primary;

			if(cancel_cfg || primary_cfg) {

				html += '<div class="wsf-modal-buttons">';

				if(cancel_cfg) {

					var cancel_obj = (typeof cancel_cfg === 'object') ? cancel_cfg : {};
					var cancel_action = cancel_obj.action ? String(cancel_obj.action) : 'wsf-close';
					var cancel_class = cancel_obj['class'] ? String(cancel_obj['class']) : 'button';
					var cancel_label = (typeof cancel_obj.label !== 'undefined') ? String(cancel_obj.label) : (settings.label_cancel || 'Cancel');

					html += '<div class="wsf-modal-buttons-cancel"><button type="button" class="' + esc_attr(cancel_class) + '" data-action="' + esc_attr(cancel_action) + '">' + esc_attr(cancel_label) + '</button></div>';
				}

				if(primary_cfg && (typeof primary_cfg === 'object')) {

					var primary_action = primary_cfg.action ? String(primary_cfg.action) : 'wsf-confirm';
					var primary_class = primary_cfg['class'] ? String(primary_cfg['class']) : 'button button-primary';
					var primary_label = (typeof primary_cfg.label !== 'undefined') ? String(primary_cfg.label) : (settings.label_confirm || '');

					html += '<div class="wsf-modal-buttons-primary"><button type="button" class="' + esc_attr(primary_class) + '" data-action="' + esc_attr(primary_action) + '">' + esc_attr(primary_label) + '</button></div>';
				}

				html += '</div>';
			}
		}

		html += '</div>';

		var append_target = $('#wpbody').length ? $('#wpbody') : $('body');
		append_target.append(html);

		this.modal_obj = $('#' + this.id);

		if(typeof options.title !== 'undefined') {

			this.set_title(options.title, !!options.title_html);
		}

		if(typeof options.content !== 'undefined') {

			this.set_content(options.content);
		}
	};

	// Bind modal events
	WS_Form_Modal.prototype.bind = function() {

		if(!this.modal_obj.length) { return; }

		var self = this;

		bind_escape_once();

		if(this.backdrop_obj.length) {

			this.backdrop_obj.off('click' + this.ns);

			if(this.close_on_backdrop) {

				this.backdrop_obj.on('click' + this.ns, function(e) {

					e.preventDefault();
					self.close('backdrop');
				});
			}
		}

		this.modal_obj.off('click' + this.ns, '[data-action]').on('click' + this.ns, '[data-action]', function(e) {

			var button_obj = $(this);
			var action = button_obj.attr('data-action');

			if(action === 'wsf-close') {

				e.preventDefault();
				self.close('close');
				return;
			}

			if(self.on_action) {

				self.on_action.call(self, action, button_obj, e);
			}
		});

		if(this.draggable) {

			this.bind_draggable();
		}
	};

	// Bind bounded header dragging
	WS_Form_Modal.prototype.bind_draggable = function() {

		var self = this;
		var modal_obj = this.modal_obj;
		var title_obj = $('.wsf-modal-title', modal_obj);
		var drag_ns = this.ns + '_drag';

		title_obj.off('mousedown' + this.ns).on('mousedown' + this.ns, function(mde) {

			if(mde.which && (mde.which !== 1)) { return; }
			if($(mde.target).closest('.wsf-modal-close').length) { return; }

			mde.preventDefault();

			var rect = modal_obj[0].getBoundingClientRect();
			var top_initial = rect.top;
			var left_initial = rect.left;
			var mouse_x_initial = mde.clientX;
			var mouse_y_initial = mde.clientY;
			var window_width = $(window).width();
			var window_height = $(window).height();
			var header_height = title_obj.outerHeight();
			var modal_width = modal_obj.outerWidth();

			$(document).off(drag_ns).on('mousemove' + drag_ns, function(mme) {

				mme.preventDefault();

				var top_new = top_initial + (mme.clientY - mouse_y_initial);
				var left_new = left_initial + (mme.clientX - mouse_x_initial);

				var bound_top_max = Math.max(0, window_height - header_height);
				var bound_left_max = Math.max(0, window_width - modal_width);

				if(top_new < 0) { top_new = 0; }
				if(top_new > bound_top_max) { top_new = bound_top_max; }
				if(left_new < 0) { left_new = 0; }
				if(left_new > bound_left_max) { left_new = bound_left_max; }

				modal_obj.css({

					top: Math.round(top_new) + 'px',
					left: Math.round(left_new) + 'px'
				});

			}).on('mouseup' + drag_ns, function() {

				$(document).off(drag_ns);
			});
		});
	};

	// Open modal
	WS_Form_Modal.prototype.open = function() {

		if(!this.modal_obj.length) { return this; }

		var was_open = this.is_open();

		if(!was_open && this.dialog) {

			this.restore_focus_el = document.activeElement;
		}

		if(this.backdrop && this.backdrop_obj.length) {

			this.backdrop_obj.show();
		}

		this.modal_obj.show();

		if(!this.dialog && this.draggable) {

			this.center();
		}

		stack_push(this);

		if(!was_open && this.dialog) {

			var container = this.modal_obj[0];

			if(!container.contains(document.activeElement)) {

				var content_inputs = get_focusable_elements($('.wsf-modal-content', this.modal_obj)[0]).filter(function(el) {

					var tag = el.tagName ? el.tagName.toLowerCase() : '';
					return (tag === 'input') || (tag === 'select') || (tag === 'textarea');
				});
				var footer_buttons = get_focusable_elements($('.wsf-modal-buttons', this.modal_obj)[0]);
				var all_focusable = get_focusable_elements(container);
				var target = content_inputs[0] || footer_buttons[0] || all_focusable[0] || container;

				if(target && (typeof target.focus === 'function')) {

					target.focus();
				}
			}
		}

		if(this.on_open) {

			this.on_open.call(this);
		}

		return this;
	};

	// Close modal
	WS_Form_Modal.prototype.close = function(reason) {

		if(typeof reason === 'undefined') { reason = 'programmatic'; }

		stack_remove(this);

		if(!this.modal_obj.length || !this.is_open()) { return this; }

		this.modal_obj.hide();

		if(this.backdrop_obj.length) {

			this.backdrop_obj.hide();
		}

		if(this.on_close) {

			this.on_close.call(this, reason);
		}

		if(this.dialog && (reason !== 'action') && this.restore_focus_el && document.contains(this.restore_focus_el) && (typeof this.restore_focus_el.focus === 'function')) {

			var restore_el = this.restore_focus_el;
			this.restore_focus_el = null;
			restore_el.focus();

		} else {

			this.restore_focus_el = null;
		}

		return this;
	};

	// Check if modal is visible
	WS_Form_Modal.prototype.is_open = function() {

		return !!(this.modal_obj.length && this.modal_obj.is(':visible'));
	};

	// Center non-dialog modal in viewport
	WS_Form_Modal.prototype.center = function() {

		if(!this.modal_obj.length) { return this; }

		var modal_width = this.modal_obj.outerWidth();
		var modal_height = this.modal_obj.outerHeight();
		var viewport_width = $(window).width();
		var viewport_height = $(window).height();

		var top_new = Math.max(0, Math.round((viewport_height / 2) - (modal_height / 2)));
		var left_new = Math.max(0, Math.round((viewport_width / 2) - (modal_width / 2)));

		this.modal_obj.css({

			top: top_new + 'px',
			left: left_new + 'px'
		});

		return this;
	};

	// Set modal title
	WS_Form_Modal.prototype.set_title = function(title, is_html) {

		var heading_obj = $('.wsf-modal-title h2', this.modal_obj);

		if(is_html) {

			heading_obj.html(title);

		} else {

			heading_obj.text(title);
		}

		return this;
	};

	// Set modal content HTML
	WS_Form_Modal.prototype.set_content = function(html) {

		$('.wsf-modal-content', this.modal_obj).html(html);
		return this;
	};

	// Get primary button element
	WS_Form_Modal.prototype.primary_button_obj = function() {

		return $('.wsf-modal-buttons-primary button', this.modal_obj).first();
	};

	// Get cancel button element
	WS_Form_Modal.prototype.cancel_button_obj = function() {

		return $('.wsf-modal-buttons-cancel button', this.modal_obj).first();
	};

	window.WS_Form_Modal = WS_Form_Modal;

	if($.WS_Form) {

		$.WS_Form.Modal = WS_Form_Modal;
	}

})(jQuery);
